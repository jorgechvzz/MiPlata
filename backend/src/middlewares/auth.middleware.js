import { verifyFirebaseToken } from '../config/firebase.js';
import { findOrLinkUser } from '../services/auth.service.js';

const SESSION_MS = 60 * 60 * 1000; // 1 hora desde el login real

function readBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.split(' ')[1] || null;
}

// Valida el token de Firebase. Si algo falla, responde y devuelve null.
async function readIdentity(req, res) {
  const idToken = readBearerToken(req);
  if (!idToken) {
    res.status(401).json({ error: 'Token no proporcionado', code: 'TOKEN_MISSING' });
    return null;
  }

  let decoded;
  try {
    decoded = await verifyFirebaseToken(idToken);
  } catch (err) {
    if (err.code === 'auth/id-token-expired') {
      res.status(401).json({ error: 'Token expirado, inicia sesión de nuevo', code: 'TOKEN_EXPIRED' });
      return null;
    }
    const isTokenProblem =
      typeof err.code === 'string' && err.code.startsWith('auth/') && err.code !== 'auth/internal-error';
    if (isTokenProblem) {
      res.status(401).json({ error: 'Token inválido', code: 'TOKEN_INVALID' });
      return null;
    }
    console.error('Error al verificar el token de Firebase:', err);
    res.status(503).json({ error: 'Servicio de autenticación no disponible', code: 'AUTH_UNAVAILABLE' });
    return null;
  }

  // auth_time es el momento del login real (en segundos). Firebase lo conserva al renovar el token,
  // así que esta comprobación sí limita la sesión a 1 hora aunque el token se haya renovado.
  const authTimeMs = Number(decoded.auth_time) * 1000;
  if (!authTimeMs || Date.now() - authTimeMs >= SESSION_MS) {
    res.status(401).json({ error: 'Sesión expirada, inicia sesión de nuevo', code: 'SESSION_EXPIRED' });
    return null;
  }

  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    emailVerified: decoded.email_verified === true,
  };
}

// Solo comprueba la identidad (token válido). NO exige correo verificado ni perfil.
// Se usa únicamente en POST /auth/profile, que no entrega ningún dato financiero.
export async function verifyFirebaseIdentity(req, res, next) {
  const identity = await readIdentity(req, res);
  if (!identity) return;
  req.firebase = identity;
  next();
}

// Protege todas las rutas privadas: token válido + correo verificado + perfil en PostgreSQL.
// Deja req.user = { userId, firebaseUid, email }, la misma forma que usaban los controladores.
export async function verifyToken(req, res, next) {
  const identity = await readIdentity(req, res);
  if (!identity) return;

  if (!identity.emailVerified) {
    return res.status(403).json({
      error: 'Debes verificar tu correo para usar MiPlata',
      code: 'EMAIL_NOT_VERIFIED',
    });
  }

  try {
    const user = await findOrLinkUser(identity);
    if (!user) {
      return res.status(403).json({ error: 'Completa tu perfil para continuar', code: 'PROFILE_REQUIRED' });
    }
    req.user = { userId: user.id, firebaseUid: identity.uid, email: user.email };
    next();
  } catch (err) {
    console.error('Error al resolver el usuario autenticado:', err);
    res.status(500).json({ error: 'Error de autenticación' });
  }
}