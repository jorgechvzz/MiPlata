import { syncProfile, getProfile } from '../services/auth.service.js';

const VALID_OCCUPATIONS = ['STUDENT', 'PART_TIME', 'FULL_TIME', 'OTHER'];
const MAX_TEXT = 100;

const isFilled = (value) => typeof value === 'string' && value.trim().length > 0;
const isTooLong = (value) => typeof value === 'string' && value.trim().length > MAX_TEXT;

function sendError(res, err) {
  const status = err.statusCode || 500;
  if (status === 500) console.error(err);
  return res.status(status).json({ error: status === 500 ? 'Error interno del servidor' : err.message });
}

// POST /api/auth/profile — guarda el perfil de quien acaba de crear su cuenta en Firebase.
export async function saveProfile(req, res) {
  try {
    const { name, lastName, location, occupation, occupationOther } = req.body ?? {};

    if (![name, lastName, location].every(isFilled)) {
      return res.status(400).json({ error: 'Nombre, apellido y lugar de residencia son obligatorios' });
    }
    if ([name, lastName, location, occupationOther].some(isTooLong)) {
      return res.status(400).json({ error: `Cada campo admite hasta ${MAX_TEXT} caracteres` });
    }
    if (!VALID_OCCUPATIONS.includes(occupation)) {
      return res.status(400).json({ error: 'Selecciona una ocupación válida' });
    }
    if (occupation === 'OTHER' && !isFilled(occupationOther)) {
      return res.status(400).json({ error: 'Especifica a qué te dedicas' });
    }

    const result = await syncProfile({
      identity: req.firebase,
      profile: { name, lastName, location, occupation, occupationOther },
    });
    return res
      .status(result.created ? 201 : 200)
      .json({ user: result.user, pendingLink: result.pendingLink ?? false });
  } catch (err) {
    return sendError(res, err);
  }
}

// GET /api/auth/me — datos del usuario autenticado (correo ya verificado).
export async function getMe(req, res) {
  try {
    const user = await getProfile(req.user.userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    return res.status(200).json({ user: { ...user, emailVerified: true } });
  } catch (err) {
    return sendError(res, err);
  }
}