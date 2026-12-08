import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Firebase Admin se usa SOLO para verificar los tokens de los usuarios.
// Verificar un token no necesita ninguna clave privada: basta el ID del proyecto,
// que no es un secreto. La app se inicia la primera vez que se necesita.
function getAdminApp() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error('Falta la variable de entorno FIREBASE_PROJECT_ID');
  }
  return getApps()[0] ?? initializeApp({ projectId });
}

// Devuelve los datos del token ({ uid, email, email_verified, ... }).
// Lanza un error (con `code`, por ejemplo 'auth/id-token-expired') si el token no es válido.
export async function verifyFirebaseToken(idToken) {
  return getAuth(getAdminApp()).verifyIdToken(idToken);
}