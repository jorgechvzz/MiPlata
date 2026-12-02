import { describe, it, expect, beforeEach } from 'vitest';
import prisma from '../src/config/db.js';
import {
  api,
  createUser,
  createAuthenticatedUser,
  createCategory,
  createTransactionRow,
} from './helpers.js';

const UUID_INEXISTENTE = '00000000-0000-4000-8000-000000000000';

let user;
let auth;
let expenseCategory;
let incomeCategory;

const expensePayload = (overrides = {}) => ({
  categoryId: expenseCategory.id,
  amount: 45.5,
  description: 'almuerzo',
  date: '2026-11-05',
  ...overrides,
});

beforeEach(async () => {
  ({ user, auth } = await createAuthenticatedUser());
  expenseCategory = await createCategory({ name: 'Comida', type: 'EXPENSE' });
  incomeCategory = await createCategory({ name: 'Sueldo', type: 'INCOME' });
});

describe('POST /api/transactions/expense', () => {
  it('registra un gasto del usuario', async () => {
    const res = await api().post('/api/transactions/expense').set(auth).send(expensePayload());

    expect(res.status).toBe(201);
    const t = res.body.transaction;
    expect(t.type).toBe('EXPENSE');
    expect(t.userId).toBe(user.id);
    expect(Number(t.amount)).toBe(45.5);
    expect(t.description).toBe('Almuerzo'); // primera letra en mayúscula
    expect(t.date.startsWith('2026-11-05')).toBe(true); // medianoche UTC (convención del proyecto)
    expect(t.category.name).toBe('Comida');

    expect(await prisma.transaction.count()).toBe(1);
  });

  it('responde 401 sin token', async () => {
    const res = await api().post('/api/transactions/expense').send(expensePayload());

    expect(res.status).toBe(401);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it.each([
    ['cero', 0],
    ['negativo', -5],
    ['no numérico', 'abc'],
  ])('responde 400 si el monto es %s', async (_caso, amount) => {
    const res = await api().post('/api/transactions/expense').set(auth).send(expensePayload({ amount }));

    expect(res.status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('responde 400 si falta la categoría', async () => {
    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ categoryId: undefined }));

    expect(res.status).toBe(400);
  });

  it('responde 400 si la fecha no es válida', async () => {
    const res = await api().post('/api/transactions/expense').set(auth).send(expensePayload({ date: 'ayer' }));

    expect(res.status).toBe(400);
  });

  it('responde 400 si la categoría es de ingreso', async () => {
    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ categoryId: incomeCategory.id }));

    expect(res.status).toBe(400);
  });

  it('responde 404 si la categoría no existe', async () => {
    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ categoryId: UUID_INEXISTENTE }));

    expect(res.status).toBe(404);
  });

  it('responde 404 si la categoría es personal de otro usuario', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    const foreign = await createCategory({ name: 'Secreta', type: 'EXPENSE', userId: other.id });

    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ categoryId: foreign.id }));

    expect(res.status).toBe(404);
    expect(await prisma.transaction.count()).toBe(0);
  });
});

describe('POST /api/transactions/income', () => {
  it('registra un ingreso', async () => {
    const res = await api()
      .post('/api/transactions/income')
      .set(auth)
      .send(expensePayload({ categoryId: incomeCategory.id, amount: 2500, description: 'sueldo' }));

    expect(res.status).toBe(201);
    expect(res.body.transaction.type).toBe('INCOME');
    expect(Number(res.body.transaction.amount)).toBe(2500);
  });

  it('responde 400 si la categoría es de gasto', async () => {
    const res = await api().post('/api/transactions/income').set(auth).send(expensePayload());

    expect(res.status).toBe(400);
  });
});

describe('GET /api/transactions', () => {
  it('lista solo los movimientos del usuario, del más reciente al más antiguo', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    await createTransactionRow({ userId: user.id, categoryId: expenseCategory.id, date: '2026-10-01' });
    await createTransactionRow({ userId: user.id, categoryId: expenseCategory.id, date: '2026-11-01' });
    await createTransactionRow({ userId: other.id, categoryId: expenseCategory.id, date: '2026-11-02' });

    const res = await api().get('/api/transactions').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.transactions).toHaveLength(2);
    expect(res.body.transactions[0].date.startsWith('2026-11-01')).toBe(true);
    expect(res.body.transactions[1].date.startsWith('2026-10-01')).toBe(true);
  });

  it('filtra por tipo', async () => {
    await createTransactionRow({ userId: user.id, categoryId: expenseCategory.id, type: 'EXPENSE' });
    await createTransactionRow({ userId: user.id, categoryId: incomeCategory.id, type: 'INCOME' });

    const res = await api().get('/api/transactions').query({ type: 'INCOME' }).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.transactions).toHaveLength(1);
    expect(res.body.transactions[0].type).toBe('INCOME');
  });

  it('responde 400 si el tipo no es válido', async () => {
    const res = await api().get('/api/transactions').query({ type: 'OTRO' }).set(auth);

    expect(res.status).toBe(400);
  });

  it('responde 401 sin token', async () => {
    const res = await api().get('/api/transactions');

    expect(res.status).toBe(401);
  });
});

describe('PUT /api/transactions/:id', () => {
  it('edita un movimiento propio', async () => {
    const t = await createTransactionRow({ userId: user.id, categoryId: expenseCategory.id, amount: 50 });

    const res = await api().put(`/api/transactions/${t.id}`).set(auth).send({ amount: 100 });

    expect(res.status).toBe(200);
    expect(Number(res.body.transaction.amount)).toBe(100);
  });

  it('responde 403 si el movimiento es de otro usuario y no lo modifica', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    const t = await createTransactionRow({ userId: other.id, categoryId: expenseCategory.id, amount: 50 });

    const res = await api().put(`/api/transactions/${t.id}`).set(auth).send({ amount: 999 });

    expect(res.status).toBe(403);
    const unchanged = await prisma.transaction.findUnique({ where: { id: t.id } });
    expect(Number(unchanged.amount)).toBe(50);
  });

  it('responde 404 si el movimiento no existe', async () => {
    const res = await api().put(`/api/transactions/${UUID_INEXISTENTE}`).set(auth).send({ amount: 10 });

    expect(res.status).toBe(404);
  });

  it('responde 400 si la nueva categoría es de otro tipo', async () => {
    const t = await createTransactionRow({ userId: user.id, categoryId: expenseCategory.id });

    const res = await api()
      .put(`/api/transactions/${t.id}`)
      .set(auth)
      .send({ categoryId: incomeCategory.id });

    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/transactions/:id', () => {
  it('elimina un movimiento propio', async () => {
    const t = await createTransactionRow({ userId: user.id, categoryId: expenseCategory.id });

    const res = await api().delete(`/api/transactions/${t.id}`).set(auth);

    expect(res.status).toBe(200);
    expect(await prisma.transaction.findUnique({ where: { id: t.id } })).toBeNull();
  });

  it('responde 403 si el movimiento es de otro usuario y no lo borra', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    const t = await createTransactionRow({ userId: other.id, categoryId: expenseCategory.id });

    const res = await api().delete(`/api/transactions/${t.id}`).set(auth);

    expect(res.status).toBe(403);
    expect(await prisma.transaction.findUnique({ where: { id: t.id } })).not.toBeNull();
  });
});


describe('validaciones del servidor en transacciones', () => {
  it.each([
    ['supera el máximo', 100000000],
    ['tiene más de 2 decimales', 10.555],
  ])('responde 400 si el monto %s', async (_caso, amount) => {
    const res = await api().post('/api/transactions/expense').set(auth).send(expensePayload({ amount }));

    expect(res.status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('acepta el monto máximo 99999999.99', async () => {
    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ amount: 99999999.99 }));

    expect(res.status).toBe(201);
    expect(Number(res.body.transaction.amount)).toBe(99999999.99);
  });

  it('responde 400 si la descripción supera 255 caracteres', async () => {
    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ description: 'a'.repeat(256) }));

    expect(res.status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('acepta una descripción de exactamente 255 caracteres', async () => {
    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ description: 'a'.repeat(255) }));

    expect(res.status).toBe(201);
  });

  it.each([
    ['no es un UUID', 'no-es-un-uuid'],
    ['es un número', 123],
  ])('responde 400 si categoryId %s', async (_caso, categoryId) => {
    const res = await api()
      .post('/api/transactions/expense')
      .set(auth)
      .send(expensePayload({ categoryId }));

    expect(res.status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('responde 400 al editar con un monto fuera de rango y no modifica el movimiento', async () => {
    const t = await createTransactionRow({ userId: user.id, categoryId: expenseCategory.id, amount: 50 });

    const res = await api().put(`/api/transactions/${t.id}`).set(auth).send({ amount: 100000000 });

    expect(res.status).toBe(400);
    const unchanged = await prisma.transaction.findUnique({ where: { id: t.id } });
    expect(Number(unchanged.amount)).toBe(50);
  });
});