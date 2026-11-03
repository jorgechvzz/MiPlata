const BASE_URL = 'http://localhost:3000/api';

export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    // Un 401 con sesión iniciada significa que el token venció o ya no sirve.
    // Se excluyen las rutas /auth/ porque ahí un 401 puede ser otra cosa
    // (por ejemplo, "la contraseña actual no es correcta").
    if (response.status === 401 && token && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    throw new Error(data?.error || data?.message || `Error ${response.status}`);
  }

  return data;
}