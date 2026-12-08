import { auth } from '../firebase.js';

const BASE_URL = '/api'; // mismo origen en desarrollo (proxy de Vite) y en producción

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code; // p. ej. EMAIL_NOT_VERIFIED, PROFILE_REQUIRED, TOKEN_EXPIRED
  }
}

async function currentToken(forceRefresh = false) {
  const current = auth.currentUser;
  if (!current) return null;
  return current.getIdToken(forceRefresh);
}

async function send(path, method, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

function expireSession() {
  window.dispatchEvent(new Event('auth:expired'));
}

// Un token desactualizado puede responder 401 (venció) o 403 EMAIL_NOT_VERIFIED
// (el token todavía dice que el correo no está verificado, aunque ya lo esté).
// SESSION_EXPIRED no se reintenta: renovar el token no cambia el auth_time de la sesión.
function needsFreshToken(res) {
  if (res.data?.code === 'SESSION_EXPIRED') return false;
  return res.status === 401 || (res.status === 403 && res.data?.code === 'EMAIL_NOT_VERIFIED');
}

export async function apiFetch(path, { method = 'GET', body } = {}) {
  let token = await currentToken(false);
  let res = await send(path, method, body, token);

  if (token && needsFreshToken(res)) {
    try {
      token = await currentToken(true);
    } catch {
      if (res.status === 401) expireSession();
      throw new ApiError('No pudimos renovar tu sesión. Inténtalo de nuevo.', res.status, res.data?.code);
    }
    res = await send(path, method, body, token);
  }

  if (!res.ok) {
    // Un 401 que persiste con sesión iniciada significa que la sesión ya no es válida.
    // Un 403 (por ejemplo, correo sin verificar) no cierra la sesión: solo se muestra.
    if (res.status === 401 && token) expireSession();

    throw new ApiError(
      res.data?.error || res.data?.message || `Error ${res.status}`,
      res.status,
      res.data?.code,
    );
  }

  return res.data;
}