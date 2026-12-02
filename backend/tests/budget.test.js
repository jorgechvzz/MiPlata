import { describe, it, expect, beforeEach } from 'vitest';
import prisma from '../src/config/db.js';
import {
  api,
  createUser,
  createAuthenticatedUser,
  createCategory,
  addTransactions,
} from './helpers.js';

let user;
let auth;
let food;
let transport;
let salary;

beforeEach(async () => {
  ({ user, auth } = await createAuthenticatedUser());
  food = await createCategory({ name: 'Comida', type: 'EXPENSE' });
  transport = await createCategory({ name: 'Transporte', type: 'EXPENSE' });
  salary = await createCategory({ name: 'Sueldo', type: 'INCOME' });
});

const payload = (overrides = {}) => ({
  categoryId: food.id,
  amountLimit: 300,
  month: 11,
  year: 2026,
  ...overrides,
});
const saveBudget = (body, headers = auth) => api().put('/api/budgets').set(headers).send(body);
const listBudgets = () => api().get('/api/budgets').query({ month: 11, year: 2026 }).set(auth);

describe('PUT /api/budgets', () => {
  it('responde 401 sin token', async () => {
    const res = await api().put('/api/budgets').send(payload());

    expect(res.status).toBe(401);
  });

  it('crea el presupuesto de una categoría para el mes', async () => {
    const res = await saveBudget(payload());

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ categoryName: 'Comida', amountLimit: '300.00', month: 11, year: 2026 });
    expect(await prisma.budget.count()).toBe(1);
  });

  it('repetir la misma categoría y mes actualiza el límite en vez de duplicarlo', async () => {
    const first = await saveBudget(payload({ amountLimit: 300 }));
    const second = await saveBudget(payload({ amountLimit: 500 }));

    expect(second.body.id).toBe(first.body.id);
    expect(second.body.amountLimit).toBe('500.00');
    expect(await prisma.budget.count()).toBe(1);
  });

  it.each([
    ['el monto es 0', { amountLimit: 0 }],
    ['el monto supera el máximo', { amountLimit: 100000000 }],
    ['el monto no es un número', { amountLimit: 'abc' }],
    ['falta la categoría', { categoryId: undefined }],
    ['el mes no existe', { month: 13 }],
    ['el año está fuera de rango', { year: 1999 }],
  ])('responde 400 si %s', async (_caso, cambios) => {
    const res = await saveBudget(payload(cambios));

    expect(res.status).toBe(400);
    expect(res.body.message).toEqual(expect.any(String));
    expect(await prisma.budget.count()).toBe(0);
  });

  it('responde 400 si la categoría es de ingreso', async () => {
    const res = await saveBudget(payload({ categoryId: salary.id }));

    expect(res.status).toBe(400);
  });

  it('responde 404 si la categoría no existe', async () => {
    const res = await saveBudget(payload({ categoryId: 'no-existe' }));

    expect(res.status).toBe(404);
  });

  it('responde 403 si la categoría es personal de otro usuario', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    const foreign = await createCategory({ name: 'Secreta', type: 'EXPENSE', userId: other.id });

    const res = await saveBudget(payload({ categoryId: foreign.id }));

    expect(res.status).toBe(403);
    expect(await prisma.budget.count()).toBe(0);
  });
});

describe('GET /api/budgets', () => {
  it('responde 401 sin token', async () => {
    const res = await api().get('/api/budgets');

    expect(res.status).toBe(401);
  });

  it.each([
    ['dentro del límite (50%)', 50, 'ok'],
    ['en el 80% exacto', 80, 'warning'],
    ['en el 99%', 99, 'warning'],
    ['en el 100% exacto', 100, 'exceeded'],
    ['por encima del límite (150%)', 150, 'exceeded'],
  ])('estado del presupuesto %s', async (_caso, gastado, esperado) => {
    await saveBudget(payload({ amountLimit: 100 }));
    await addTransactions(user.id, [['EXPENSE', gastado, '2026-11-10', food.id]]);

    const res = await listBudgets();

    expect(res.status).toBe(200);
    expect(res.body.budgets[0]).toMatchObject({
      status: esperado,
      percentage: gastado,
      spent: gastado.toFixed(2),
    });
  });

  it('ordena por porcentaje de uso y suma los totales', async () => {
    await saveBudget(payload({ categoryId: food.id, amountLimit: 100 }));
    await saveBudget(payload({ categoryId: transport.id, amountLimit: 100 }));
    await addTransactions(user.id, [
      ['EXPENSE', 50, '2026-11-10', food.id],
      ['EXPENSE', 120, '2026-11-11', transport.id],
    ]);

    const res = await listBudgets();

    expect(res.body.budgets.map((b) => b.categoryName)).toEqual(['Transporte', 'Comida']);
    expect(res.body.totalLimit).toBe('200.00');
    expect(res.body.totalSpent).toBe('170.00');
  });

  it('solo muestra los presupuestos y gastos del usuario', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    await prisma.budget.create({
      data: { userId: other.id, categoryId: food.id, amountLimit: 100, month: 11, year: 2026 },
    });
    await addTransactions(other.id, [['EXPENSE', 500, '2026-11-10', food.id]]);
    await saveBudget(payload({ amountLimit: 100 }));
    await addTransactions(user.id, [['EXPENSE', 20, '2026-11-10', food.id]]);

    const res = await listBudgets();

    expect(res.body.budgets).toHaveLength(1);
    expect(res.body.budgets[0].spent).toBe('20.00');
  });

  it('solo cuenta los gastos del mes (primer y último día incluidos)', async () => {
    await saveBudget(payload({ amountLimit: 1000 }));
    await addTransactions(user.id, [
      ['EXPENSE', 999, '2026-10-31', food.id],
      ['EXPENSE', 10, '2026-11-01', food.id],
      ['EXPENSE', 20, '2026-11-30', food.id],
      ['EXPENSE', 999, '2026-12-01', food.id],
    ]);

    const res = await listBudgets();

    expect(res.body.budgets[0].spent).toBe('30.00');
  });

  it('responde 400 si el mes no es válido', async () => {
    const res = await api().get('/api/budgets').query({ month: 13, year: 2026 }).set(auth);

    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/budgets/:id', () => {
  it('elimina un presupuesto propio', async () => {
    const created = await saveBudget(payload());

    const res = await api().delete(`/api/budgets/${created.body.id}`).set(auth);

    expect(res.status).toBe(200);
    expect(await prisma.budget.count()).toBe(0);
  });

  it('responde 403 si el presupuesto es de otro usuario y no lo borra', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    const foreign = await prisma.budget.create({
      data: { userId: other.id, categoryId: food.id, amountLimit: 100, month: 11, year: 2026 },
    });

    const res = await api().delete(`/api/budgets/${foreign.id}`).set(auth);

    expect(res.status).toBe(403);
    expect(await prisma.budget.count()).toBe(1);
  });

  it('responde 404 si el presupuesto no existe', async () => {
    const res = await api().delete('/api/budgets/no-existe').set(auth);

    expect(res.status).toBe(404);
  });
});