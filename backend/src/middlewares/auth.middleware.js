import jwt from 'jsonwebtoken';

export function verifyToken(req, res, next) {
  // 1. El token viaja en el header Authorization, formato: "Bearer <token>"
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.split(' ')[1]; // separa "Bearer" del token real

  try {
    // 2. Verificar firma y expiración (jwt.verify lanza error si algo falla)
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Adjuntar los datos del usuario a la request, para usarlos en el controlador
    req.user = { userId: payload.userId, email: payload.email };

    next(); // todo bien, continúa hacia el controlador de la ruta
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado, inicia sesión de nuevo' });
    }
    return res.status(401).json({ error: 'Token inválido' });
  }
}