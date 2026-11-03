import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import prisma from '../config/db.js';
import jwt from 'jsonwebtoken';
import { sendVerificationEmail, sendPasswordResetEmail } from './email.service.js';
import { capitalizeFirst, capitalizeWords } from '../utils/text.js';
//REGISTER
export async function registerUser({email, password, name, lastName, location, occupation, occupationOther,}){
  // 1. Verificar que el correo no exista ya
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    const error = new Error('Ya existe una cuenta con ese correo');
    error.statusCode = 409; // Conflict
    throw error;
  }
  
  // 2. Encriptar la contraseña (nunca se guarda en texto plano)
  const passwordHash = await bcrypt.hash(password, 10);
  const verificationToken = crypto.randomBytes(32).toString('hex');
  const verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h


  // 3. Crear el usuario
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: capitalizeWords(name),
      lastName: capitalizeWords(lastName),
      location: capitalizeWords(location),
      occupation,
      occupationOther: occupation === 'OTHER' ? capitalizeFirst(occupationOther) : null,
      verificationToken,
      verificationTokenExpires,
    },
  });

  try {
    await sendVerificationEmail(user.email, verificationToken);
  } catch (err) {
    console.error('Error enviando correo de verificación:', err.message);
    // No bloqueamos el registro si falla el envío; el usuario ya quedó creado en BD
  }

  // 4. No devolver nunca el hash de la contraseña al cliente
  const {
    passwordHash: _,
    verificationToken: __,
    verificationTokenExpires: ___,
    resetPasswordToken: ____,
    resetPasswordExpires: _____,
    ...userWithoutPassword
  } = user;
  return { token, user: userWithoutPassword };
}
// ... registerUser ya existente arriba ...



//LOGIN
export async function loginUser({ email, password }) {
  // 1. Buscar el usuario por email
  const user = await prisma.user.findUnique({ where: { email } });

  // 2. Mensaje genérico si el usuario no existe (nunca reveles cuál campo falló)
  if (!user) {
    const error = new Error('Correo o contraseña incorrectos');
    error.statusCode = 401;
    throw error;
  }

  // 3. Comparar la contraseña enviada contra el hash guardado
  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    const error = new Error('Correo o contraseña incorrectos');
    error.statusCode = 401;
    throw error;
  }
  
  if (!user.isVerified) {
    const error = new Error('Debes verificar tu correo antes de iniciar sesión');
    error.statusCode = 403;
    throw error;
  }

  // 4. Generar el JWT
  const token = jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
  );

  // 5. Devolver el token y los datos públicos del usuario
  const { passwordHash: _, ...userWithoutPassword } = user;
  return { token, user: userWithoutPassword };

}

//VERIFICAR CORREO
export async function verifyEmail(token) {
  const user = await prisma.user.findUnique({ where: { verificationToken: token } });

  if (!user) {
    const error = new Error('Token de verificación inválido');
    error.statusCode = 400;
    throw error;
  }
  if (user.verificationTokenExpires < new Date()) {
    const error = new Error('El token de verificación expiró, solicita uno nuevo');
    error.statusCode = 400;
    throw error;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { isVerified: true, verificationToken: null, verificationTokenExpires: null },
  });

  return { message: 'Cuenta verificada correctamente' };
}

export async function requestPasswordReset(email) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Respuesta genérica siempre, exista o no el correo (evita revelar qué correos están registrados)
  if (!user) {
    return { message: 'Si el correo existe, se envió un enlace de recuperación' };
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h

  await prisma.user.update({
    where: { id: user.id },
    data: { resetPasswordToken: resetToken, resetPasswordExpires },
  });

  try {
    await sendPasswordResetEmail(user.email, resetToken);
  } catch (err) {
    console.error('Error enviando correo de recuperación:', err.message);
  }

  return { message: 'Si el correo existe, se envió un enlace de recuperación' };
}

export async function resetPassword({ token, newPassword }) {
  const user = await prisma.user.findUnique({ where: { resetPasswordToken: token } });

  if (!user) {
    const error = new Error('Token de recuperación inválido');
    error.statusCode = 400;
    throw error;
  }
  if (user.resetPasswordExpires < new Date()) {
    const error = new Error('El token de recuperación expiró, solicita uno nuevo');
    error.statusCode = 400;
    throw error;
  }

  const newPasswordHash = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: newPasswordHash, resetPasswordToken: null, resetPasswordExpires: null },
  });

  return { message: 'Contraseña restablecida correctamente' };
}

//CAMBIAR CONTRASEÑA
export async function changePassword({ userId, currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    const error = new Error('Usuario no encontrado');
    error.statusCode = 404;
    throw error;
  }

  const passwordMatches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!passwordMatches) {
    const error = new Error('La contraseña actual no es correcta');
    error.statusCode = 401;
    throw error;
  }

  const isSamePassword = await bcrypt.compare(newPassword, user.passwordHash);
  if (isSamePassword) {
    const error = new Error('La nueva contraseña debe ser diferente a la actual');
    error.statusCode = 400;
    throw error;
  }

  const newPasswordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newPasswordHash },
  });

  return { message: 'Contraseña actualizada correctamente' };
}