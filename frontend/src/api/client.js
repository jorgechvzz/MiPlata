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

export async function apiFetch(path, { method = 'GET', body } = {}) {
  let token = await currentToken(false);
  let res = await send(path, method, body, token);

  // Si el token venció, pedir uno nuevo a Firebase y reintentar una sola vez
  if (res.status === 401 && token) {
    try {
      token = await currentToken(true);
    } catch {
      expireSession();
      throw new ApiError('Tu sesión ha expirado. Inicia sesión de nuevo.', 401, 'TOKEN_EXPIRED');
    }
    res = await send(path, method, body, token);
  }

  if (!res.ok) {
    // Con sesión iniciada, un 401 que persiste significa que la sesión ya no es válida
    if (res.status === 401 && token) expireSession();

    throw new ApiError(
      res.data?.error || res.data?.message || `Error ${res.status}`,
      res.status,
      res.data?.code,
    );
  }

  return res.data;
}