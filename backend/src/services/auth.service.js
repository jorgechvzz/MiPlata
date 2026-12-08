import prisma from '../config/db.js';
import { capitalizeFirst, capitalizeWords } from '../utils/text.js';

// Solo estos campos salen hacia el cliente (lista permitida, no lista de exclusión)
function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    lastName: user.lastName,
    location: user.location,
    occupation: user.occupation,
    occupationOther: user.occupationOther,
    email: user.email,
    createdAt: user.createdAt,
  };
}

// Los correos se comparan sin distinguir mayúsculas: Firebase los guarda en minúsculas
// y las cuentas antiguas pudieron registrarse con otras.
const findByEmail = (email) =>
  prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Usuario de PostgreSQL que corresponde a una identidad de Firebase con correo VERIFICADO.
// Si no está vinculado todavía pero existe una cuenta anterior con ese correo, se vincula
// conservando todos sus datos. Es seguro repetirla y soporta peticiones simultáneas.
export async function findOrLinkUser({ uid, email }) {
  const linked = await prisma.user.findUnique({ where: { firebaseUid: uid } });
  if (linked) return linked;

  if (email) {
    await prisma.user.updateMany({
      where: { email: { equals: email, mode: 'insensitive' }, firebaseUid: null },
      data: { firebaseUid: uid, isVerified: true },
    });
  }
  return prisma.user.findUnique({ where: { firebaseUid: uid } });
}

// Crea o actualiza el perfil de la persona autenticada. Es idempotente: llamarla varias veces
// no duplica registros.
export async function syncProfile({ identity, profile }) {
  const { uid, email, emailVerified } = identity;
  if (!email) throw httpError(400, 'La cuenta de Firebase no tiene un correo asociado');

  const profileData = {
    name: capitalizeWords(profile.name),
    lastName: capitalizeWords(profile.lastName),
    location: capitalizeWords(profile.location),
    occupation: profile.occupation,
    occupationOther: profile.occupation === 'OTHER' ? capitalizeFirst(profile.occupationOther) : null,
  };

  // 1) Ya vinculado: se actualiza el perfil
  const existing = await prisma.user.findUnique({ where: { firebaseUid: uid } });
  if (existing) {
    const user = await prisma.user.update({
      where: { id: existing.id },
      data: { ...profileData, ...(emailVerified ? { isVerified: true } : {}) },
    });
    return { user: toPublicUser(user), created: false };
  }

  // 2) Cuenta anterior a Firebase con el mismo correo
  const legacy = await findByEmail(email);
  if (legacy) {
    if (legacy.firebaseUid && legacy.firebaseUid !== uid) {
      throw httpError(409, 'Ese correo ya está asociado a otra cuenta');
    }
    // Sin correo verificado NO se vincula (cualquiera puede registrar un correo ajeno en Firebase);
    // el vínculo se hace en el primer acceso con el correo ya verificado.
    if (!emailVerified) return { user: null, created: false, pendingLink: true };

    const user = await prisma.user.update({
      where: { id: legacy.id },
      data: { firebaseUid: uid, isVerified: true }, // se conservan sus datos actuales
    });
    return { user: toPublicUser(user), created: false };
  }

  // 3) Usuario nuevo
  try {
    const user = await prisma.user.create({
      data: { email: email.toLowerCase(), firebaseUid: uid, isVerified: emailVerified, ...profileData },
    });
    return { user: toPublicUser(user), created: true };
  } catch (err) {
    // Dos peticiones simultáneas: la otra ya lo creó
    if (err.code === 'P2002') {
      const created = await prisma.user.findUnique({ where: { firebaseUid: uid } });
      if (created) return { user: toPublicUser(created), created: false };
    }
    throw err;
  }
}

export async function getProfile(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return user ? toPublicUser(user) : null;
}