// Traduce los códigos de error de Firebase Auth a mensajes en español.
const FIREBASE_MESSAGES = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/invalid-email': 'El correo no es válido.',
  'auth/email-already-in-use': 'Ya existe una cuenta con ese correo.',
  'auth/weak-password': 'La contraseña es demasiado débil.',
  'auth/user-disabled': 'Esta cuenta está deshabilitada.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu internet e inténtalo de nuevo.',
};

export function errorMessage(err, fallback = 'Ocurrió un error. Inténtalo de nuevo.') {
  // Los errores de la API ya vienen en español desde el backend
  if (err?.name === 'ApiError') return err.message;
  return FIREBASE_MESSAGES[err?.code] ?? fallback;
}