import {
  registerUser,
  loginUser,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
  changePassword,
} from '../services/auth.service.js';

const VALID_OCCUPATIONS = ['STUDENT', 'PART_TIME', 'FULL_TIME', 'OTHER'];

export async function register(req, res) {
  try {
    const { email, password, name, lastName, location, occupation, occupationOther } = req.body;

    if (!email || !password || !name?.trim() || !lastName?.trim() || !location?.trim()) {
      return res.status(400).json({
        error: 'Nombre, apellido, correo, lugar de residencia y contraseña son obligatorios',
      });
    }
    if (!VALID_OCCUPATIONS.includes(occupation)) {
      return res.status(400).json({ error: 'Selecciona una ocupación válida' });
    }
    if (occupation === 'OTHER' && !occupationOther?.trim()) {
      return res.status(400).json({ error: 'Especifica a qué te dedicas' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
    }

    const user = await registerUser({
      email, password, name, lastName, location, occupation, occupationOther,
    });
    return res.status(201).json({ user });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Error interno del servidor' });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Correo y contraseña son obligatorios' });
    }

    const result = await loginUser({ email, password });
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Error interno del servidor' });
  }
}

export async function logout(req, res) {
  return res.status(200).json({ message: 'Sesión cerrada correctamente' });
}

export async function changePasswordHandler(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Contraseña actual y nueva son obligatorias' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' });
    }

    const result = await changePassword({
      userId: req.user.userId,
      currentPassword,
      newPassword,
    });

    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Error interno del servidor' });
  }
}

export async function verifyEmailHandler(req, res) {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).json({ error: 'Token no proporcionado' });

    const result = await verifyEmail(token);
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Error interno del servidor' });
  }
}

export async function forgotPasswordHandler(req, res) {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'El correo es obligatorio' });

    const result = await requestPasswordReset(email);
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Error interno del servidor' });
  }
}

export async function resetPasswordHandler(req, res) {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Token y nueva contraseña son obligatorios' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' });
    }

    const result = await resetPassword({ token, newPassword });
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Error interno del servidor' });
  }
}