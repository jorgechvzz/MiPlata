// Firebase simulado para las pruebas: ninguna prueba llama a Google.
// Un «token» de prueba es un texto con el formato:
//   fake|<uid>|<correo>|<1 si el correo está verificado, 0 si no>|<auth_time opcional, en segundos>
// Si no se indica auth_time, se usa la hora actual (sesión recién iniciada).
// Los textos especiales 'expired' y 'network-error' simulan esos fallos.

export const EXPIRED_TOKEN = 'expired';
export const NETWORK_ERROR_TOKEN = 'network-error';

export function makeToken({ uid, email, verified = true }) {
  return `fake|${uid}|${email}|${verified ? 1 : 0}`;
}

export async function fakeVerifyFirebaseToken(idToken) {
  if (idToken === EXPIRED_TOKEN) {
    throw Object.assign(new Error('Token vencido'), { code: 'auth/id-token-expired' });
  }
  if (idToken === NETWORK_ERROR_TOKEN) {
    throw Object.assign(new Error('Sin red'), { code: 'app/network-error' });
  }

  const [prefix, uid, email, verified, authTime] = String(idToken).split('|');
  if (prefix !== 'fake' || !uid) {
    throw Object.assign(new Error('Token mal formado'), { code: 'auth/argument-error' });
  }

  return {
    uid,
    email,
    email_verified: verified === '1',
    auth_time: authTime ? Number(authTime) : Math.floor(Date.now() / 1000),
  };
}