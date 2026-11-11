import {
  getMonthlyHistory,
  getTransactionsInRange,
  getSavingsVsGoal,
} from '../services/report.service.js';

const DEFAULT_MONTHS = 12;
const MAX_MONTHS = 60; // 5 años
const MONTH_REGEX = /^(\d{4})-(0[1-9]|1[0-2])$/; // "YYYY-MM"

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function parseMonth(value) {
  const match = MONTH_REGEX.exec(value ?? '');
  if (!match) return null;
  const year = Number(match[1]);
  if (year < 2000 || year > 2100) return null;
  return { year, month: Number(match[2]) };
}

/**
 * Lee el rango de la consulta (lo comparten el historial y la exportación):
 *  - ?months=N                → últimos N meses (incluye el actual)
 *  - ?from=YYYY-MM&to=YYYY-MM → rango personalizado (ambos meses inclusivos)
 * Devuelve { year, month, count } o lanza un error 400.
 */
function resolveRange(query) {
  const { from, to, months } = query;

  if (from !== undefined || to !== undefined) {
    const f = parseMonth(from);
    const t = parseMonth(to);
    if (!f || !t) throw badRequest('from y to deben tener el formato YYYY-MM');

    const count = (t.year - f.year) * 12 + (t.month - f.month) + 1;
    if (count < 1) throw badRequest('from no puede ser posterior a to');
    if (count > MAX_MONTHS) throw badRequest(`El rango máximo es de ${MAX_MONTHS} meses`);

    return { year: f.year, month: f.month, count };
  }

  const count = months === undefined ? DEFAULT_MONTHS : Number(months);
  if (!Number.isInteger(count) || count < 1 || count > MAX_MONTHS) {
    throw badRequest(`months debe ser un entero entre 1 y ${MAX_MONTHS}`);
  }

  // "Mes actual" con hora local (igual que alertas y sugerencias)
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - (count - 1), 1);
  return { year: first.getFullYear(), month: first.getMonth() + 1, count };
}

function sendError(res, error, fallbackMessage) {
  res.status(error.status || 500).json({ message: error.message || fallbackMessage });
}

export async function monthlyHistory(req, res) {
  try {
    const { year, month, count } = resolveRange(req.query);
    const history = await getMonthlyHistory(req.user.userId, year, month, count);
    res.json(history);
  } catch (error) {
    sendError(res, error, 'Error al obtener el historial');
  }
}

export async function rangeTransactions(req, res) {
  try {
    const { year, month, count } = resolveRange(req.query);
    const transactions = await getTransactionsInRange(req.user.userId, year, month, count);
    res.json(transactions);
  } catch (error) {
    sendError(res, error, 'Error al obtener los movimientos');
  }
}

export async function savingsVsGoal(req, res) {
  try {
    const { year, month, count } = resolveRange(req.query);
    const result = await getSavingsVsGoal(req.user.userId, year, month, count);
    res.json(result);
  } catch (error) {
    sendError(res, error, 'Error al obtener la comparación de ahorro');
  }
}