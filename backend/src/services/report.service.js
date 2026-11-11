import prisma from '../config/db.js';

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Límites (UTC) de un rango de meses seguidos.
 * Convención del proyecto: las fechas se guardan como medianoche UTC, por eso
 * los límites usan UTC y el final es EXCLUSIVO (`lt`).
 */
function getRangeBounds(startYear, startMonth, count) {
  return {
    start: new Date(Date.UTC(startYear, startMonth - 1, 1)),
    end: new Date(Date.UTC(startYear, startMonth - 1 + count, 1)),
  };
}

/**
 * Historial mes a mes: `count` meses seguidos a partir de (startYear, startMonth).
 * startMonth va de 1 a 12. Devuelve SIEMPRE `count` elementos: los meses sin
 * movimientos salen en 0 (así el gráfico no tiene huecos).
 */
export async function getMonthlyHistory(userId, startYear, startMonth, count) {
  const { start, end } = getRangeBounds(startYear, startMonth, count);

  const transactions = await prisma.transaction.findMany({
    where: { userId, date: { gte: start, lt: end } },
    select: { type: true, amount: true, date: true },
  });

  // 1) Un "cubo" vacío por cada mes del rango
  const buckets = new Map();
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(startYear, startMonth - 1 + i, 1));
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    buckets.set(`${year}-${month}`, { month, year, income: 0, expenses: 0 });
  }

  // 2) Repartir cada transacción en su mes
  for (const t of transactions) {
    const key = `${t.date.getUTCFullYear()}-${t.date.getUTCMonth() + 1}`;
    const bucket = buckets.get(key);
    if (!bucket) continue;

    const amount = Number(t.amount); // Prisma devuelve Decimal
    if (t.type === 'INCOME') bucket.income += amount;
    else bucket.expenses += amount;
  }

  // 3) Balance del mes y balance acumulado dentro del rango elegido
  let accumulated = 0;
  return [...buckets.values()].map((b) => {
    const balance = b.income - b.expenses;
    accumulated += balance;
    return {
      month: b.month,
      year: b.year,
      income: round2(b.income),
      expenses: round2(b.expenses),
      balance: round2(balance),
      accumulated: round2(accumulated),
    };
  });
}

/**
 * Movimientos del rango, ordenados por fecha, listos para exportar (CSV/PDF).
 * `date` sale como "YYYY-MM-DD" (la parte UTC, igual que se guardó).
 */
export async function getTransactionsInRange(userId, startYear, startMonth, count) {
  const { start, end } = getRangeBounds(startYear, startMonth, count);

  const transactions = await prisma.transaction.findMany({
    where: { userId, date: { gte: start, lt: end } },
    include: { category: { select: { name: true } } },
    orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
  });

  return transactions.map((t) => ({
    id: t.id,
    date: t.date.toISOString().slice(0, 10),
    type: t.type,
    category: t.category.name,
    description: t.description ?? '',
    amount: Number(t.amount),
  }));
}

/**
 * Meta de ahorro vs. ahorro real, mes a mes.
 * Ahorro real = ingresos - gastos del mes (la misma definición de saving.service.js,
 * por eso se reutiliza el historial mensual). Estados idénticos a /savings:
 *   achieved    → ahorro >= meta
 *   in_progress → ahorro > 0 pero menor a la meta
 *   not_started → ahorro <= 0
 *   no_goal     → ese mes no tiene meta (no cuenta para la consistencia)
 *
 * `closed` indica que el mes ya terminó. El mes en curso (y los futuros) NO entran
 * en el resumen de consistencia: todavía pueden cambiar. "Mes actual" se decide
 * con hora local, igual que alertas y sugerencias.
 */
export async function getSavingsVsGoal(userId, startYear, startMonth, count) {
  const history = await getMonthlyHistory(userId, startYear, startMonth, count);
  const endYear = history[history.length - 1].year;

  const goals = await prisma.savingsGoal.findMany({
    where: { userId, year: { gte: startYear, lte: endYear } },
    select: { month: true, year: true, targetAmount: true },
  });
  const targetByMonth = new Map(
    goals.map((g) => [`${g.year}-${g.month}`, Number(g.targetAmount)]),
  );

  const now = new Date();
  const currentIndex = now.getFullYear() * 12 + now.getMonth();

  const months = history.map((m) => {
    const target = targetByMonth.get(`${m.year}-${m.month}`) ?? null;
    const saved = m.balance; // ingresos - gastos

    let status = 'no_goal';
    if (target !== null) {
      if (saved >= target) status = 'achieved';
      else if (saved > 0) status = 'in_progress';
      else status = 'not_started';
    }

    return {
      month: m.month,
      year: m.year,
      target,
      saved,
      difference: target === null ? null : round2(saved - target),
      status,
      closed: m.year * 12 + (m.month - 1) < currentIndex,
    };
  });

  // Consistencia: solo meses terminados que tenían meta
  const evaluated = months.filter((m) => m.closed && m.target !== null);
  const achieved = evaluated.filter((m) => m.status === 'achieved').length;
  const avg = (key) =>
    evaluated.length > 0
      ? round2(evaluated.reduce((sum, m) => sum + m[key], 0) / evaluated.length)
      : null;

  return {
    months,
    summary: {
      evaluatedMonths: evaluated.length,
      achievedMonths: achieved,
      consistency:
        evaluated.length > 0 ? Math.round((achieved / evaluated.length) * 100) : null,
      avgSaved: avg('saved'),
      avgTarget: avg('target'),
      monthsWithoutGoal: months.filter((m) => m.closed && m.target === null).length,
    },
  };
}