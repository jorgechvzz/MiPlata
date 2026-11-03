// Lee la fecha de vencimiento (en milisegundos) que viene dentro del JWT.
// Devuelve null si el token no se puede leer.
export function getTokenExpiry(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    return exp ? exp * 1000 : null;
  } catch {
    return null;
  }
}