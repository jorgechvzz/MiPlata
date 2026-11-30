import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/config/db.js';
import { makeToken } from './fakeFirebase.js';

export const api = () => request(app);

// Datos válidos para POST /api/auth/profile (se pueden sobrescribir)
export const profileData = (overrides = {}) => ({
  name: 'ana',
  lastName: 'pérez',
  location: 'lima, perú',
  occupation: 'STUDENT',
  ...overrides,
});

// Cabecera Authorization con un token de Firebase simulado
export const authHeader = ({ uid, email, verified = true }) => ({
  Authorization: `Bearer ${makeToken({ uid, email, verified })}`,
});

// Inserta un usuario directo en la base. Por defecto queda vinculado a una identidad de Firebase
// (uid-<correo>); con firebaseUid: null se simula una cuenta anterior a Firebase.
export function createUser({ email = 'ana@test.com', firebaseUid, isVerified = true } = {}) {
  return prisma.user.create({
    data: {
      email,
      firebaseUid: firebaseUid === undefined ? `uid-${email}` : firebaseUid,
      name: 'Ana',
      lastName: 'Pérez',
      location: 'Lima',
      occupation: 'STUDENT',
      isVerified,
    },
  });
}

// Crea un usuario con correo verificado y su cabecera de autenticación
export async function createAuthenticatedUser(overrides = {}) {
  const user = await createUser(overrides);
  const token = makeToken({ uid: user.firebaseUid, email: user.email, verified: true });
  return { user, token, auth: { Authorization: `Bearer ${token}` } };
}

// Categoría global (userId null) o personal de un usuario
export function createCategory({ name = 'Comida', type = 'EXPENSE', userId = null } = {}) {
  return prisma.category.create({ data: { name, type, userId } });
}

// Inserta un movimiento directo en la base
export function createTransactionRow({ userId, categoryId, type = 'EXPENSE', amount = 50, date = '2026-11-01' }) {
  return prisma.transaction.create({
    data: { userId, categoryId, type, amount, date: new Date(date) },
  });
}

// Inserta varios movimientos de una vez: rows = [['EXPENSE', 100, '2026-10-05'], ...]
// El 4.º valor (opcional) es el id de la categoría; si falta, se crea una categoría genérica por tipo.
export async function addTransactions(userId, rows) {
  const defaults = {};
  for (const [type, amount, date, categoryId] of rows) {
    if (!categoryId && !defaults[type]) {
      const category = await createCategory({ name: type === 'INCOME' ? 'Ingreso' : 'Gasto', type });
      defaults[type] = category.id;
    }
    await createTransactionRow({ userId, categoryId: categoryId ?? defaults[type], type, amount, date });
  }
}