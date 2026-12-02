import { describe, it, expect, beforeEach } from 'vitest';
import {
  api,
  createUser,
  createAuthenticatedUser,
  createCategory,
  addTransactions,
} from './helpers.js';

let user;
let auth;

beforeEach(async () => {
  ({ user, auth } = await createAuthenticatedUser());
});

const NOVEMBER = { startDate: '2026-11-01', endDate: '2026-11-30' };

describe('Dashboard: autenticación', () => {
  it.each([
    '/api/dashboard/summary',
    '/api/dashboard/expenses-by-category',
    '/api/dashboard/evolution',
  ])('%s responde 401 sin token', async (path) => {
    const res = await api().get(path);

    expect(res.status).toBe(401);
  });
});

describe('GET /api/dashboard/summary', () => {
  it('calcula ingresos, gastos y balance del rango, con el último día incluido', async () => {
    await addTransactions(user.id, [
      ['INCOME', 999, '2026-10-31'], // antes del rango
      ['INCOME', 1000, '2026-11-02'],
      ['EXPENSE', 300, '2026-11-05'],
      ['EXPENSE', 50, '2026-11-30'], // último día del rango
      ['EXPENSE', 999, '2026-12-01'], // después del rango
    ]);

    const res = await api().get('/api/dashboard/summary').query(NOVEMBER).set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      totalIncome: '1000.00',
      totalExpense: '350.00',
      balance: '650.00',
    });
  });

  it('solo cuenta los movimientos del usuario', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    await addTransactions(other.id, [['EXPENSE', 999, '2026-11-05']]);

    const res = await api().get('/api/dashboard/summary').query(NOVEMBER).set(auth);

    expect(res.body.totalExpense).toBe('0.00');
  });

  it('con month y year incluye el día 1 del mes (las fechas se manejan en UTC)', async () => {
    await addTransactions(user.id, [
      ['INCOME', 100, '2026-11-01'],
      ['INCOME', 999, '2026-10-31'],
      ['INCOME', 999, '2026-12-01'],
    ]);

    const res = await api().get('/api/dashboard/summary').query({ month: 11, year: 2026 }).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.totalIncome).toBe('100.00');
    expect(res.body.startDate).toBe('2026-11-01');
    expect(res.body.endDate).toBe('2026-11-30');
  });

  it.each([
    ['startDate es posterior a endDate', { startDate: '2026-11-30', endDate: '2026-11-01' }],
    ['las fechas no son válidas', { startDate: 'ayer', endDate: 'hoy' }],
    ['el mes no existe', { month: 13, year: 2026 }],
  ])('responde 400 si %s', async (_caso, query) => {
    const res = await api().get('/api/dashboard/summary').query(query).set(auth);

    expect(res.status).toBe(400);
    expect(res.body.message).toEqual(expect.any(String));
  });
});

describe('GET /api/dashboard/expenses-by-category', () => {
  it('agrupa los gastos por categoría con su porcentaje, sin ingresos ni datos ajenos', async () => {
    const food = await createCategory({ name: 'Comida', type: 'EXPENSE' });
    const transport = await createCategory({ name: 'Transporte', type: 'EXPENSE' });
    const other = await createUser({ email: 'otro@test.com' });
    await addTransactions(user.id, [
      ['EXPENSE', 300, '2026-11-05', food.id],
      ['EXPENSE', 100, '2026-11-06', transport.id],
      ['INCOME', 1000, '2026-11-02'], // un ingreso no cuenta como gasto
    ]);
    await addTransactions(other.id, [['EXPENSE', 999, '2026-11-05', food.id]]);

    const res = await api().get('/api/dashboard/expenses-by-category').query(NOVEMBER).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.totalExpense).toBe('400.00');
    expect(res.body.categories).toEqual([
      expect.objectContaining({ categoryName: 'Comida', amount: '300.00', percentage: 75 }),
      expect.objectContaining({ categoryName: 'Transporte', amount: '100.00', percentage: 25 }),
    ]);
  });

  it('sin gastos devuelve total 0 y lista vacía', async () => {
    const res = await api().get('/api/dashboard/expenses-by-category').query(NOVEMBER).set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ totalExpense: '0.00', categories: [] });
  });

  it('responde 400 si el rango no es válido', async () => {
    const res = await api()
      .get('/api/dashboard/expenses-by-category')
      .query({ startDate: '2026-11-30', endDate: '2026-11-01' })
      .set(auth);

    expect(res.status).toBe(400);
  });
});

describe('GET /api/dashboard/evolution', () => {
  it('agrupa por mes, en orden cronológico y con el último día incluido', async () => {
    await addTransactions(user.id, [
      ['INCOME', 1000, '2026-09-10'],
      ['EXPENSE', 200, '2026-09-15'],
      ['EXPENSE', 100, '2026-10-03'],
      ['INCOME', 500, '2026-11-30'], // último día del rango
      ['EXPENSE', 7, '2026-12-01'], // fuera del rango
    ]);

    const res = await api()
      .get('/api/dashboard/evolution')
      .query({ startDate: '2026-09-01', endDate: '2026-11-30', groupBy: 'month' })
      .set(auth);

    expect(res.status).toBe(200);
    expect(res.body.groupBy).toBe('month');
    expect(res.body.data).toEqual([
      { period: '2026-09', income: '1000.00', expense: '200.00', balance: '800.00' },
      { period: '2026-10', income: '0.00', expense: '100.00', balance: '-100.00' },
      { period: '2026-11', income: '500.00', expense: '0.00', balance: '500.00' },
    ]);
  });

  it('agrupa por semana, y cada semana se identifica con su lunes', async () => {
    await addTransactions(user.id, [
      ['EXPENSE', 10, '2026-11-01'], // domingo: pertenece a la semana del lunes 26 de octubre
      ['EXPENSE', 20, '2026-11-03'], // martes
      ['EXPENSE', 30, '2026-11-08'], // domingo: semana del lunes 2 de noviembre
      ['EXPENSE', 40, '2026-11-09'], // lunes
    ]);

    const res = await api()
      .get('/api/dashboard/evolution')
      .query({ startDate: '2026-10-26', endDate: '2026-11-15', groupBy: 'week' })
      .set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data.map((row) => [row.period, row.expense])).toEqual([
      ['2026-10-26', '10.00'],
      ['2026-11-02', '50.00'],
      ['2026-11-09', '40.00'],
    ]);
  });

  it('solo cuenta los movimientos del usuario', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    await addTransactions(other.id, [['EXPENSE', 999, '2026-11-05']]);

    const res = await api().get('/api/dashboard/evolution').query(NOVEMBER).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('responde 400 si las fechas no son válidas', async () => {
    const res = await api()
      .get('/api/dashboard/evolution')
      .query({ startDate: 'ayer', endDate: 'hoy' })
      .set(auth);

    expect(res.status).toBe(400);
  });

  it('responde 400 si startDate es posterior a endDate', async () => {
    const res = await api()
      .get('/api/dashboard/evolution')
      .query({ startDate: '2026-11-30', endDate: '2026-11-01' })
      .set(auth);

    expect(res.status).toBe(400);
  });
});