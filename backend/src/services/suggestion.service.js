import prisma from '../config/db.js';

const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const money = (n) => currency.format(n);

// Umbrales de las reglas (ajustables)
const TOTAL_CHANGE_PERCENT = 10;     // variación del gasto total para considerarla relevante
const CATEGORY_CHANGE_PERCENT = 30;  // variación mínima por categoría
const CATEGORY_CHANGE_AMOUNT = 20;   // ...y diferencia mínima en soles, para evitar ruido
const HIGH_SPENDING_RATIO = 80;      // % de los ingresos a partir del cual se avisa
const GOOD_SAVING_RATIO = 50;        // gasto <= 50% de los ingresos se considera muy bueno
const TOP_CATEGORY_CONCENTRATION = 50;

function daysInMonth(month, year) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function previousMonth(month, year) {
  return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
}

// Del día 1 al día lastDay (inclusive); el límite final es exclusivo.
function periodRange(month, year, lastDay) {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month - 1, lastDay + 1)),
  };
}

async function expensesByCategory(userId, { start, end }) {
  const grouped = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type: 'EXPENSE', date: { gte: start, lt: end } },
    _sum: { amount: true },
  });
  return new Map(grouped.map((g) => [g.categoryId, Number(g._sum.amount ?? 0)]));
}

const TYPE_ORDER = { warning: 0, positive: 1, info: 2 };

export async function getSuggestions(userId, month, year, today = new Date()) {
  const isCurrentMonth = month === today.getMonth() + 1 && year === today.getFullYear();
  const totalDays = daysInMonth(month, year);
  // Si el mes aún no termina, se compara contra el MISMO tramo del mes anterior (día 1 al día de hoy)
  const cutoffDay = isCurrentMonth ? today.getDate() : totalDays;

  const prev = previousMonth(month, year);
  const prevCutoff = Math.min(cutoffDay, daysInMonth(prev.month, prev.year));

  const currentRange = periodRange(month, year, cutoffDay);
  const prevRange = periodRange(prev.month, prev.year, prevCutoff);

  const [currentByCat, prevByCat, incomeAgg] = await Promise.all([
    expensesByCategory(userId, currentRange),
    expensesByCategory(userId, prevRange),
    prisma.transaction.aggregate({
      where: { userId, type: 'INCOME', date: { gte: currentRange.start, lt: currentRange.end } },
      _sum: { amount: true },
    }),
  ]);

  const categoryIds = [...new Set([...currentByCat.keys(), ...prevByCat.keys()])];
  const categories = categoryIds.length
    ? await prisma.category.findMany({
        where: { id: { in: categoryIds } },
        select: { id: true, name: true },
      })
    : [];
  const nameById = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const nameOf = (id) => nameById[id] ?? 'Sin categoría';

  const sum = (map) => [...map.values()].reduce((s, v) => s + v, 0);
  const currentTotal = sum(currentByCat);
  const prevTotal = sum(prevByCat);
  const income = Number(incomeAgg._sum.amount ?? 0);

  const curName = MONTH_NAMES[month - 1];
  const prevName = MONTH_NAMES[prev.month - 1];
  const verb = isCurrentMonth ? 'Llevas' : 'Gastaste';
  const currentLabel = isCurrentMonth ? `lo que va de ${curName}` : curName;
  const prevLabel = isCurrentMonth ? `el mismo periodo de ${prevName}` : prevName;
  const incomeLabel = isCurrentMonth ? 'este mes' : curName;

  const suggestions = [];
  const add = (type, id, title, message) => suggestions.push({ id, type, title, message });

  // Regla 1: gasto total vs. mes anterior
  if (currentTotal > 0 && prevTotal > 0) {
    const change = ((currentTotal - prevTotal) / prevTotal) * 100;
    const pct = Math.round(Math.abs(change));
    const detail = `${verb} ${money(currentTotal)} en ${currentLabel}`;

    if (change >= TOTAL_CHANGE_PERCENT) {
      add('warning', 'total-up', 'Gastas más que el mes pasado',
        `${detail}, un ${pct}% más que en ${prevLabel} (${money(prevTotal)}).`);
    } else if (change <= -TOTAL_CHANGE_PERCENT) {
      add('positive', 'total-down', 'Gastas menos que el mes pasado',
        `${detail}, un ${pct}% menos que en ${prevLabel} (${money(prevTotal)}).`);
    } else {
      add('info', 'total-similar', 'Tu gasto va parecido al del mes pasado',
        `${detail}, similar a ${prevLabel} (${money(prevTotal)}).`);
    }
  }

  // Reglas 2 y 5: categorías que suben o bajan de forma notable
  const changes = [];
  for (const [categoryId, current] of currentByCat) {
    const before = prevByCat.get(categoryId) ?? 0;
    if (before <= 0) continue;
    changes.push({ categoryId, current, before, diff: current - before, pct: ((current - before) / before) * 100 });
  }
  // Categorías que gastaste el mes pasado y este mes aún no (bajan al 100%)
  for (const [categoryId, before] of prevByCat) {
    if (!currentByCat.has(categoryId) && before > 0) {
      changes.push({ categoryId, current: 0, before, diff: -before, pct: -100 });
    }
  }

  changes
    .filter((c) => c.pct >= CATEGORY_CHANGE_PERCENT && c.diff >= CATEGORY_CHANGE_AMOUNT)
    .sort((a, b) => b.diff - a.diff)
    .slice(0, 2)
    .forEach((c) =>
      add('warning', `category-up-${c.categoryId}`, `${nameOf(c.categoryId)} está subiendo`,
        `${verb} ${money(c.current)} en ${nameOf(c.categoryId)}, un ${Math.round(c.pct)}% más (${money(c.diff)} extra) que en ${prevLabel}.`)
    );

  // Solo se felicita por una baja si el mes ya tiene gasto registrado (si no, es solo que el mes recién empieza)
  if (currentTotal > 0) {
    changes
      .filter((c) => c.pct <= -CATEGORY_CHANGE_PERCENT && -c.diff >= CATEGORY_CHANGE_AMOUNT)
      .sort((a, b) => a.diff - b.diff)
      .slice(0, 1)
      .forEach((c) =>
        add('positive', `category-down-${c.categoryId}`, `Reduciste el gasto en ${nameOf(c.categoryId)}`,
          `Pasaste de ${money(c.before)} a ${money(c.current)} (${Math.round(Math.abs(c.pct))}% menos) en comparación con ${prevLabel}.`)
      );
  }

  // Regla 3: categoría con mayor gasto
  if (currentTotal > 0) {
    const [topId, topAmount] = [...currentByCat.entries()].sort((a, b) => b[1] - a[1])[0];
    const share = (topAmount / currentTotal) * 100;
    const concentrated = share >= TOP_CATEGORY_CONCENTRATION;
    add(concentrated ? 'warning' : 'info', 'top-category',
      `Tu mayor gasto es ${nameOf(topId)}`,
      `${money(topAmount)} en ${currentLabel}, el ${Math.round(share)}% de tus gastos.` +
        (concentrated ? ' Concentra más de la mitad de lo que gastas.' : ''));
  }

  // Regla 4: gasto vs. ingresos del periodo
  if (income > 0 && currentTotal > 0) {
    const ratio = (currentTotal / income) * 100;
    if (ratio >= 100) {
      add('warning', 'over-income', 'Gastas más de lo que ingresas',
        `Tus gastos (${money(currentTotal)}) superan tus ingresos (${money(income)}) de ${incomeLabel}.`);
    } else if (ratio >= HIGH_SPENDING_RATIO) {
      add('warning', 'high-ratio', 'Estás usando casi todos tus ingresos',
        `Ya gastaste el ${Math.round(ratio)}% de tus ingresos de ${incomeLabel} (${money(currentTotal)} de ${money(income)}).`);
    } else if (ratio <= GOOD_SAVING_RATIO) {
      add('positive', 'good-saving', 'Estás ahorrando bien',
        `Solo has gastado el ${Math.round(ratio)}% de tus ingresos de ${incomeLabel}.`);
    }
  }

  suggestions.sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type]);

  return {
    month,
    year,
    comparedUntilDay: cutoffDay,
    isPartial: isCurrentMonth && cutoffDay < totalDays,
    comparedWith: `${prevName} ${prev.year}`,
    suggestions,
  };
}