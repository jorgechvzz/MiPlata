import prisma from '../config/db.js';

const WARNING_THRESHOLD = 80; // % del presupuesto a partir del cual se avisa

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Rango del mes en UTC; el límite final es exclusivo (igual que en el dashboard).
function monthRange(month, year) {
  return {
    startDate: new Date(Date.UTC(year, month - 1, 1)),
    endDate: new Date(Date.UTC(year, month, 1)),
  };
}

function getStatus(percentage) {
  if (percentage >= 100) return 'exceeded';
  if (percentage >= WARNING_THRESHOLD) return 'warning';
  return 'ok';
}

export async function upsertBudget(userId, { categoryId, amountLimit, month, year }) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });

  if (!category) throw httpError(404, 'La categoría no existe.');
  if (category.type !== 'EXPENSE') {
    throw httpError(400, 'Solo se puede asignar presupuesto a categorías de gasto.');
  }
  if (category.userId && category.userId !== userId) {
    throw httpError(403, 'No tienes acceso a esta categoría.');
  }

  const budget = await prisma.budget.upsert({
    where: { userId_categoryId_month_year: { userId, categoryId, month, year } },
    update: { amountLimit },
    create: { userId, categoryId, amountLimit, month, year },
    include: { category: { select: { name: true } } },
  });

  return {
    id: budget.id,
    categoryId: budget.categoryId,
    categoryName: budget.category.name,
    amountLimit: Number(budget.amountLimit).toFixed(2),
    month: budget.month,
    year: budget.year,
  };
}

// Presupuestos del mes con el gasto acumulado de cada categoría.
export async function getBudgetsWithProgress(userId, month, year) {
  const { startDate, endDate } = monthRange(month, year);

  const [budgets, spentByCategory] = await Promise.all([
    prisma.budget.findMany({
      where: { userId, month, year },
      include: { category: { select: { name: true } } },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId, type: 'EXPENSE', date: { gte: startDate, lt: endDate } },
      _sum: { amount: true },
    }),
  ]);

  const spentById = Object.fromEntries(
    spentByCategory.map((g) => [g.categoryId, Number(g._sum.amount ?? 0)])
  );

  const items = budgets
    .map((b) => {
      const limit = Number(b.amountLimit);
      const spent = spentById[b.categoryId] ?? 0;
      const percentage = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        id: b.id,
        categoryId: b.categoryId,
        categoryName: b.category.name,
        amountLimit: limit.toFixed(2),
        spent: spent.toFixed(2),
        remaining: (limit - spent).toFixed(2), // negativo si se excedió
        percentage: Number(percentage.toFixed(1)),
        status: getStatus(percentage),
      };
    })
    .sort((a, b) => b.percentage - a.percentage); // las más comprometidas primero

  const totalLimit = items.reduce((s, i) => s + Number(i.amountLimit), 0);
  const totalSpent = items.reduce((s, i) => s + Number(i.spent), 0);

  return {
    month,
    year,
    totalLimit: totalLimit.toFixed(2),
    totalSpent: totalSpent.toFixed(2),
    budgets: items,
  };
}

export async function deleteBudget(userId, budgetId) {
  const budget = await prisma.budget.findUnique({ where: { id: budgetId } });

  if (!budget) throw httpError(404, 'El presupuesto no existe.');
  if (budget.userId !== userId) throw httpError(403, 'No tienes acceso a este presupuesto.');

  await prisma.budget.delete({ where: { id: budgetId } });
}