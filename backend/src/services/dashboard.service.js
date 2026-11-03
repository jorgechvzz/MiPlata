import prisma from '../config/db.js';

export async function getMonthlySummary(userId, startDate, endDate) {
  const [incomeAgg, expenseAgg] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId, type: 'INCOME', date: { gte: startDate, lt: endDate } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: startDate, lt: endDate } },
      _sum: { amount: true },
    }),
  ]);

  const totalIncome = Number(incomeAgg._sum.amount ?? 0);
  const totalExpense = Number(expenseAgg._sum.amount ?? 0);
  const balance = totalIncome - totalExpense;

  return {
    startDate: startDate.toISOString().slice(0, 10),
    endDate: new Date(endDate.getTime() - 1).toISOString().slice(0, 10), // endDate es exclusivo; restamos 1ms para mostrar el último día real incluido
    totalIncome: totalIncome.toFixed(2),
    totalExpense: totalExpense.toFixed(2),
    balance: balance.toFixed(2),
  };
}

export async function getExpensesByCategory(userId, startDate, endDate) {
  const grouped = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type: 'EXPENSE', date: { gte: startDate, lt: endDate } },
    _sum: { amount: true },
  });

  const rangeInfo = {
    startDate: startDate.toISOString().slice(0, 10),
    endDate: new Date(endDate.getTime() - 1).toISOString().slice(0, 10),
  };

  if (grouped.length === 0) {
    return { ...rangeInfo, totalExpense: '0.00', categories: [] };
  }

  const categoryIds = grouped.map((g) => g.categoryId);
  const categories = await prisma.category.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true, name: true },
  });
  const nameById = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  const totalExpense = grouped.reduce((sum, g) => sum + Number(g._sum.amount ?? 0), 0);

  const categoriesData = grouped
    .map((g) => {
      const amount = Number(g._sum.amount ?? 0);
      const percentage = totalExpense > 0 ? (amount / totalExpense) * 100 : 0;
      return {
        categoryId: g.categoryId,
        categoryName: nameById[g.categoryId] ?? 'Sin categoría',
        amount: amount.toFixed(2),
        percentage: Number(percentage.toFixed(1)),
      };
    })
    .sort((a, b) => Number(b.amount) - Number(a.amount));

  return { ...rangeInfo, totalExpense: totalExpense.toFixed(2), categories: categoriesData };
}

export async function getEvolution(userId, startDate, endDate, groupBy) {
  const transactions = await prisma.transaction.findMany({
    where: { userId, date: { gte: startDate, lt: endDate } },
    select: { type: true, amount: true, date: true },
    orderBy: { date: 'asc' },
  });

  const buckets = new Map(); // clave del periodo -> { income, expense }

  for (const tx of transactions) {
    const key = groupBy === 'week' ? getWeekKey(tx.date) : getMonthKey(tx.date);
    if (!buckets.has(key)) buckets.set(key, { income: 0, expense: 0 });
    const bucket = buckets.get(key);
    const amount = Number(tx.amount);
    if (tx.type === 'INCOME') bucket.income += amount;
    else bucket.expense += amount;
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => (a > b ? 1 : -1)) // orden cronológico ascendente
    .map(([period, { income, expense }]) => ({
      period,
      income: income.toFixed(2),
      expense: expense.toFixed(2),
      balance: (income - expense).toFixed(2),
    }));
}

function getMonthKey(date) {
  const d = new Date(date);
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${d.getUTCFullYear()}-${month}`;
}

function getWeekKey(date) {
  const d = new Date(date);
  const day = d.getUTCDay(); // 0 = domingo
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}