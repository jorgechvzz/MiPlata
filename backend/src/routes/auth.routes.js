import { Router } from 'express';
import { verifyToken, verifyFirebaseIdentity } from '../middlewares/auth.middleware.js';
import { saveProfile, getMe } from '../controllers/auth.controller.js';

const router = Router();

// Registro, inicio de sesión, verificación de correo y recuperación de contraseña
// los gestiona Firebase Authentication desde el frontend; el backend solo valida tokens.

// Único endpoint que acepta una cuenta con el correo aún sin verificar: solo guarda el perfil
router.post('/profile', verifyFirebaseIdentity, saveProfile);
router.get('/me', verifyToken, getMe);

export default router;