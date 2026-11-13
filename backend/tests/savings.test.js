import { describe, it, expect, beforeEach } from 'vitest';
import prisma from '../src/config/db.js';
import {
  getSavingsProgress,
  upsertSavingsGoal,
  deleteSavingsGoal,
} from '../src/services/saving.service.js';
import { createUser, addTransactions } from './helpers.js';

let user;
beforeEach(async () => {
  user = await createUser();
});

const goal = (targetAmount, month = 11, year = 2026) =>
  prisma.savingsGoal.create({ data: { userId: user.id, month, year, targetAmount } });

describe('getSavingsProgress', () => {
  it('sin meta devuelve lo ahorrado y goal en null', async () => {
    await addTransactions(user.id, [
      ['INCOME', 1000, '2026-11-02'],
      ['EXPENSE', 300, '2026-11-05'],
    ]);

    const result = await getSavingsProgress(user.id, 11, 2026);

    expect(result).toMatchObject({ income: '1000.00', expense: '300.00', saved: '700.00', goal: null });
  });

  it.each([
    ['cumplida (ahorro mayor a la meta)', 1000, 400, { status: 'achieved', percentage: 120, remaining: '0.00', surplus: '100.00' }],
    ['cumplida (ahorro igual a la meta)', 1000, 500, { status: 'achieved', percentage: 100, remaining: '0.00', surplus: '0.00' }],
    ['en progreso', 1000, 800, { status: 'in_progress', percentage: 40, remaining: '300.00', surplus: '0.00' }],
    ['sin ahorro (gastos iguales a ingresos)', 1000, 1000, { status: 'not_started', percentage: 0, remaining: '500.00', surplus: '0.00' }],
    ['sin ahorro (gastos mayores a ingresos)', 1000, 1100, { status: 'not_started', percentage: 0, remaining: '600.00', surplus: '0.00' }],
  ])('meta de S/ 500: %s', async (_caso, ingresos, gastos, esperado) => {
    await goal(500);
    await addTransactions(user.id, [
      ['INCOME', ingresos, '2026-11-02'],
      ['EXPENSE', gastos, '2026-11-05'],
    ]);

    const result = await getSavingsProgress(user.id, 11, 2026);

    expect(result).toMatchObject(esperado);
    expect(result.goal.targetAmount).toBe('500.00');
  });

  it('solo cuenta los movimientos del mes (primer y último día incluidos)', async () => {
    await addTransactions(user.id, [
      ['INCOME', 999, '2026-10-31'], // mes anterior
      ['INCOME', 100, '2026-11-01'],
      ['INCOME', 200, '2026-11-30'],
      ['INCOME', 999, '2026-12-01'], // mes siguiente
    ]);

    const result = await getSavingsProgress(user.id, 11, 2026);

    expect(result.income).toBe('300.00');
  });
});

describe('upsertSavingsGoal', () => {
  it('crea la meta y, al repetir el mes, actualiza la misma en vez de duplicarla', async () => {
    const first = await upsertSavingsGoal(user.id, { targetAmount: 500, month: 11, year: 2026 });
    const second = await upsertSavingsGoal(user.id, { targetAmount: 800, month: 11, year: 2026 });

    expect(second.id).toBe(first.id);
    expect(second.targetAmount).toBe('800.00');
    expect(await prisma.savingsGoal.count()).toBe(1);
  });

  it('un mes distinto crea otra meta', async () => {
    await upsertSavingsGoal(user.id, { targetAmount: 500, month: 11, year: 2026 });
    await upsertSavingsGoal(user.id, { targetAmount: 500, month: 12, year: 2026 });

    expect(await prisma.savingsGoal.count()).toBe(2);
  });
});

describe('deleteSavingsGoal', () => {
  it('elimina una meta propia', async () => {
    const created = await goal(500);

    await deleteSavingsGoal(user.id, created.id);

    expect(await prisma.savingsGoal.count()).toBe(0);
  });

  it('responde 404 si la meta no existe', async () => {
    await expect(deleteSavingsGoal(user.id, 'no-existe')).rejects.toMatchObject({ status: 404 });
  });

  it('responde 403 si la meta es de otro usuario y no la borra', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    const foreign = await prisma.savingsGoal.create({
      data: { userId: other.id, month: 11, year: 2026, targetAmount: 500 },
    });

    await expect(deleteSavingsGoal(user.id, foreign.id)).rejects.toMatchObject({ status: 403 });
    expect(await prisma.savingsGoal.count()).toBe(1);
  });
});