import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import prisma from '../src/config/db.js';
import {
  getMonthlyHistory,
  getTransactionsInRange,
  getSavingsVsGoal,
} from '../src/services/report.service.js';
import {
  api,
  createUser,
  createAuthenticatedUser,
  createCategory,
  addTransactions,
} from './helpers.js';

describe('getMonthlyHistory', () => {
  let user;
  beforeEach(async () => {
    user = await createUser();
  });

  it('devuelve siempre `count` meses, con ceros si no hay movimientos', async () => {
    const history = await getMonthlyHistory(user.id, 2026, 9, 3);

    expect(history.map((m) => [m.year, m.month])).toEqual([[2026, 9], [2026, 10], [2026, 11]]);
    for (const m of history) {
      expect(m).toMatchObject({ income: 0, expenses: 0, balance: 0, accumulated: 0 });
    }
  });

  it('cruza el cambio de año', async () => {
    const history = await getMonthlyHistory(user.id, 2026, 11, 3);

    expect(history.map((m) => [m.year, m.month])).toEqual([[2026, 11], [2026, 12], [2027, 1]]);
  });

  it('reparte ingresos y gastos por mes y calcula balance y acumulado', async () => {
    await addTransactions(user.id, [
      ['INCOME', 1000, '2026-09-10'],
      ['EXPENSE', 400, '2026-09-15'],
      ['EXPENSE', 100, '2026-10-03'],
      ['INCOME', 500, '2026-11-20'],
    ]);

    const history = await getMonthlyHistory(user.id, 2026, 9, 3);

    expect(history.map((m) => m.income)).toEqual([1000, 0, 500]);
    expect(history.map((m) => m.expenses)).toEqual([400, 100, 0]);
    expect(history.map((m) => m.balance)).toEqual([600, -100, 500]);
    expect(history.map((m) => m.accumulated)).toEqual([600, 500, 1000]);
  });

  it('incluye el primer y el último día del rango y deja fuera lo de afuera', async () => {
    await addTransactions(user.id, [
      ['EXPENSE', 1, '2026-08-31'], // un día antes del rango
      ['EXPENSE', 10, '2026-09-01'], // primer día
      ['EXPENSE', 20, '2026-09-30'],
      ['EXPENSE', 40, '2026-10-01'], // primer día de octubre: va a octubre, no a septiembre
      ['EXPENSE', 80, '2026-11-30'], // último día del rango
      ['EXPENSE', 160, '2026-12-01'], // un día después
    ]);

    const history = await getMonthlyHistory(user.id, 2026, 9, 3);

    expect(history.map((m) => m.expenses)).toEqual([30, 40, 80]);
  });

  it('solo cuenta los movimientos del usuario', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    await addTransactions(other.id, [['EXPENSE', 999, '2026-09-10']]);

    const history = await getMonthlyHistory(user.id, 2026, 9, 1);

    expect(history[0].expenses).toBe(0);
  });

  it('redondea a 2 decimales (0.1 + 0.2 = 0.3)', async () => {
    await addTransactions(user.id, [
      ['INCOME', 0.1, '2026-09-05'],
      ['INCOME', 0.2, '2026-09-06'],
    ]);

    const [september] = await getMonthlyHistory(user.id, 2026, 9, 1);

    expect(september.income).toBe(0.3);
  });
});

describe('getTransactionsInRange', () => {
  it('devuelve los movimientos del rango ordenados por fecha y listos para exportar', async () => {
    const user = await createUser();
    const food = await createCategory({ name: 'Comida', type: 'EXPENSE' });
    const row = (extra) => ({
      userId: user.id,
      categoryId: food.id,
      type: 'EXPENSE',
      ...extra,
    });
    await prisma.transaction.createMany({
      data: [
        row({ amount: 30, date: new Date('2026-10-05'), description: 'Almuerzo' }),
        row({ amount: 12.5, date: new Date('2026-09-20') }), // sin descripción
        row({ amount: 99, date: new Date('2026-12-01') }), // fuera del rango
      ],
    });

    const rows = await getTransactionsInRange(user.id, 2026, 9, 3);

    expect(rows.map((r) => r.date)).toEqual(['2026-09-20', '2026-10-05']);
    expect(rows[0]).toMatchObject({ type: 'EXPENSE', category: 'Comida', description: '', amount: 12.5 });
    expect(rows[1].description).toBe('Almuerzo');
  });
});

describe('getSavingsVsGoal', () => {
  let user;
  const goal = (month, year, targetAmount) =>
    prisma.savingsGoal.create({ data: { userId: user.id, month, year, targetAmount } });

  beforeEach(async () => {
    // Solo se simula la fecha (no los temporizadores): "hoy" es el 12 de noviembre de 2026
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 12, 12, 0, 0));
    user = await createUser();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calcula estado, mes terminado, diferencia y consistencia de cada mes', async () => {
    await goal(8, 2026, 500);
    await goal(9, 2026, 500);
    await goal(10, 2026, 300);
    await goal(11, 2026, 300); // mes en curso
    await addTransactions(user.id, [
      ['INCOME', 700, '2026-08-05'], ['EXPENSE', 100, '2026-08-10'], // ahorra 600
      ['INCOME', 300, '2026-09-05'], ['EXPENSE', 100, '2026-09-10'], // ahorra 200
      ['EXPENSE', 50, '2026-10-10'], // ahorra -50
      ['INCOME', 400, '2026-11-05'], // ahorra 400 (mes en curso)
    ]);

    // Julio a diciembre: julio sin meta, diciembre es futuro y sin meta
    const { months, summary } = await getSavingsVsGoal(user.id, 2026, 7, 6);

    expect(months.map((m) => m.status)).toEqual([
      'no_goal', 'achieved', 'in_progress', 'not_started', 'achieved', 'no_goal',
    ]);
    expect(months.map((m) => m.closed)).toEqual([true, true, true, true, false, false]);
    expect(months.map((m) => m.saved)).toEqual([0, 600, 200, -50, 400, 0]);
    expect(months.map((m) => m.difference)).toEqual([null, 100, -300, -350, 100, null]);

    // Solo cuentan agosto, septiembre y octubre (terminados y con meta)
    expect(summary).toEqual({
      evaluatedMonths: 3,
      achievedMonths: 1,
      consistency: 33,
      avgSaved: 250,
      avgTarget: 433.33,
      monthsWithoutGoal: 1, // julio
    });
  });

  it('sin meses terminados con meta, la consistencia queda en null', async () => {
    await goal(11, 2026, 300); // solo el mes en curso
    await addTransactions(user.id, [['INCOME', 400, '2026-11-05']]);

    const { summary } = await getSavingsVsGoal(user.id, 2026, 11, 1);

    expect(summary).toEqual({
      evaluatedMonths: 0,
      achievedMonths: 0,
      consistency: null,
      avgSaved: null,
      avgTarget: null,
      monthsWithoutGoal: 0,
    });
  });

  it('ahorrar exactamente la meta cuenta como cumplida', async () => {
    await goal(10, 2026, 500);
    await addTransactions(user.id, [['INCOME', 500, '2026-10-05']]);

    const { months, summary } = await getSavingsVsGoal(user.id, 2026, 10, 1);

    expect(months[0].status).toBe('achieved');
    expect(summary.consistency).toBe(100);
  });
});

describe('Rangos de fechas de los reportes (resolveRange)', () => {
  let user;
  let auth;
  beforeEach(async () => {
    ({ user, auth } = await createAuthenticatedUser());
  });

  it('sin parámetros devuelve 12 meses y el último es el mes actual', async () => {
    const res = await api().get('/api/reports/monthly-history').set(auth);

    const now = new Date();
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(12);
    expect(res.body.at(-1)).toMatchObject({ year: now.getFullYear(), month: now.getMonth() + 1 });
  });

  it('?months=3 devuelve los últimos 3 meses', async () => {
    const res = await api().get('/api/reports/monthly-history').query({ months: 3 }).set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
  });

  it('?from y ?to devuelven ese rango, incluidos ambos meses', async () => {
    const res = await api()
      .get('/api/reports/monthly-history')
      .query({ from: '2025-11', to: '2026-02' })
      .set(auth);

    expect(res.status).toBe(200);
    expect(res.body.map((m) => [m.year, m.month])).toEqual([
      [2025, 11], [2025, 12], [2026, 1], [2026, 2],
    ]);
  });

  it.each([
    ['months es 0', { months: 0 }],
    ['months supera 60', { months: 61 }],
    ['months no es entero', { months: 1.5 }],
    ['months no es un número', { months: 'abc' }],
    ['falta to', { from: '2026-01' }],
    ['falta from', { to: '2026-01' }],
    ['el mes no existe', { from: '2026-13', to: '2026-14' }],
    ['from es posterior a to', { from: '2026-05', to: '2026-02' }],
    ['el rango supera 60 meses', { from: '2020-01', to: '2026-01' }],
    ['el año está fuera de rango', { from: '1999-01', to: '1999-03' }],
  ])('responde 400 si %s', async (_caso, query) => {
    const res = await api().get('/api/reports/monthly-history').query(query).set(auth);

    expect(res.status).toBe(400);
    expect(res.body.message).toEqual(expect.any(String));
  });

  it.each([
    '/api/reports/monthly-history',
    '/api/reports/transactions',
    '/api/reports/savings-vs-goal',
  ])('%s valida el rango igual', async (path) => {
    const res = await api().get(path).query({ months: 0 }).set(auth);

    expect(res.status).toBe(400);
  });

  it('el reporte de movimientos devuelve el rango pedido', async () => {
    await addTransactions(user.id, [['EXPENSE', 25, '2026-09-10']]);

    const res = await api()
      .get('/api/reports/transactions')
      .query({ from: '2026-09', to: '2026-09' })
      .set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ date: '2026-09-10', type: 'EXPENSE', amount: 25 });
  });

  it('el reporte de meta de ahorro devuelve meses y resumen', async () => {
    const res = await api().get('/api/reports/savings-vs-goal').query({ months: 2 }).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.months).toHaveLength(2);
    expect(res.body).toHaveProperty('summary.consistency');
  });

  it('responde 401 sin token', async () => {
    const res = await api().get('/api/reports/monthly-history');

    expect(res.status).toBe(401);
  });
});