import { Router } from 'express';
import {
  register, login, logout, changePasswordHandler,
  verifyEmailHandler, forgotPasswordHandler, resetPasswordHandler,
} from '../controllers/auth.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import prisma from '../config/db.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/verify-email', verifyEmailHandler);
router.post('/forgot-password', forgotPasswordHandler);
router.post('/reset-password', resetPasswordHandler);
router.put('/change-password', verifyToken, changePasswordHandler);

router.get('/me', verifyToken, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: { id: true, name: true, email: true, createdAt: true },
  });
  res.status(200).json({ user });
});

router.post('/logout', verifyToken, logout);

export default router;