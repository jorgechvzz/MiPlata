import prisma from '../config/db.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Rango del mes en UTC; el límite final es exclusivo (igual que en presupuestos).
function monthRange(month, year) {
  return {
    startDate: new Date(Date.UTC(year, month - 1, 1)),
    endDate: new Date(Date.UTC(year, month, 1)),
  };
}

// Meta del mes + cuánto se lleva ahorrado (ingresos - gastos del mes).
// Si no hay meta, igual devuelve lo ahorrado, con goal: null.
export async function getSavingsProgress(userId, month, year) {
  const { startDate, endDate } = monthRange(month, year);
  const dateFilter = { gte: startDate, lt: endDate };

  const [goal, incomeAgg, expenseAgg] = await Promise.all([
    prisma.savingsGoal.findUnique({
      where: { userId_month_year: { userId, month, year } },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: 'INCOME', date: dateFilter },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: dateFilter },
      _sum: { amount: true },
    }),
  ]);

  const income = Number(incomeAgg._sum.amount ?? 0);
  const expense = Number(expenseAgg._sum.amount ?? 0);
  const saved = income - expense; // puede ser negativo

  const base = {
    month,
    year,
    income: income.toFixed(2),
    expense: expense.toFixed(2),
    saved: saved.toFixed(2),
    goal: null,
  };
  if (!goal) return base;

  const target = Number(goal.targetAmount);
  const percentage = target > 0 ? Math.max(0, (saved / target) * 100) : 0;

  let status = 'not_started'; // todavía no hay ahorro (gastos >= ingresos)
  if (saved >= target) status = 'achieved';
  else if (saved > 0) status = 'in_progress';

  return {
    ...base,
    goal: { id: goal.id, targetAmount: target.toFixed(2) },
    percentage: Number(percentage.toFixed(1)),
    remaining: Math.max(0, target - saved).toFixed(2),
    surplus: Math.max(0, saved - target).toFixed(2),
    status,
  };
}

export async function upsertSavingsGoal(userId, { targetAmount, month, year }) {
  const goal = await prisma.savingsGoal.upsert({
    where: { userId_month_year: { userId, month, year } },
    update: { targetAmount },
    create: { userId, targetAmount, month, year },
  });

  return {
    id: goal.id,
    targetAmount: Number(goal.targetAmount).toFixed(2),
    month: goal.month,
    year: goal.year,
  };
}

export async function deleteSavingsGoal(userId, goalId) {
  const goal = await prisma.savingsGoal.findUnique({ where: { id: goalId } });

  if (!goal) throw httpError(404, 'La meta no existe.');
  if (goal.userId !== userId) throw httpError(403, 'No tienes acceso a esta meta.');

  await prisma.savingsGoal.delete({ where: { id: goalId } });
}