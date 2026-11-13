import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/config/db.js';

export const api = () => request(app);

export const PASSWORD = 'Secreta123';

// Datos válidos para POST /api/auth/register (se pueden sobrescribir)
export const newUserData = (overrides = {}) => ({
  email: 'ana@test.com',
  password: PASSWORD,
  name: 'ana',
  lastName: 'pérez',
  location: 'lima, perú',
  occupation: 'STUDENT',
  ...overrides,
});

// Inserta un usuario directo en la base (con un hash barato para que las pruebas sean rápidas)
export async function createUser({ email = 'ana@test.com', password = PASSWORD, isVerified = true } = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  return prisma.user.create({
    data: {
      email,
      passwordHash,
      name: 'Ana',
      lastName: 'Pérez',
      location: 'Lima',
      occupation: 'STUDENT',
      isVerified,
    },
  });
}

// Crea un usuario verificado y obtiene su token iniciando sesión por la API (como haría el frontend)
export async function createAuthenticatedUser(overrides = {}) {
  const email = overrides.email ?? 'ana@test.com';
  const user = await createUser({ email, password: PASSWORD });
  const res = await api().post('/api/auth/login').send({ email, password: PASSWORD });
  return { user, token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` } };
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