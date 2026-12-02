import { getMonthlySummary, getExpensesByCategory, getEvolution } from '../services/dashboard.service.js';

// Resuelve un rango de fechas desde los query params:
// - Si vienen startDate y endDate, se usan directamente (endDate se trata como inclusivo).
// - Si no, se arma el rango a partir de month/year (por defecto: mes actual).
// Todas las fechas se manejan en UTC: así se guardan los movimientos (medianoche UTC).
function resolveDateRange(req) {
  const now = new Date();

  if (req.query.startDate && req.query.endDate) {
    const startDate = new Date(req.query.startDate);
    const rawEndDate = new Date(req.query.endDate);
    const isValid =
      !isNaN(startDate.getTime()) && !isNaN(rawEndDate.getTime()) && startDate <= rawEndDate;

    const endDate = new Date(rawEndDate);
    endDate.setUTCDate(endDate.getUTCDate() + 1); // límite exclusivo, para incluir todo el día de endDate

    return { startDate, endDate, isValid };
  }

  const month = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;
  const year = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();
  const isValid =
    Number.isInteger(month) && month >= 1 && month <= 12 &&
    Number.isInteger(year) && year >= 2000 && year <= 2100;

  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month, 1));

  return { startDate, endDate, isValid };
}

export async function monthlySummary(req, res) {
  try {
    const userId = req.user.userId;
    const { startDate, endDate, isValid } = resolveDateRange(req);

    if (!isValid) {
      return res.status(400).json({
        message: 'Rango inválido. Usa month/year (mes 1-12) o startDate/endDate (YYYY-MM-DD, startDate <= endDate).',
      });
    }

    const summary = await getMonthlySummary(userId, startDate, endDate);
    res.json(summary);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al obtener el resumen.' });
  }
}

export async function expensesByCategory(req, res) {
  try {
    const userId = req.user.userId;
    const { startDate, endDate, isValid } = resolveDateRange(req);

    if (!isValid) {
      return res.status(400).json({
        message: 'Rango inválido. Usa month/year (mes 1-12) o startDate/endDate (YYYY-MM-DD, startDate <= endDate).',
      });
    }

    const data = await getExpensesByCategory(userId, startDate, endDate);
    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al obtener los gastos por categoría.' });
  }
}

export async function evolution(req, res) {
  try {
    const userId = req.user.userId;
    const groupBy = req.query.groupBy === 'week' ? 'week' : 'month';
    const now = new Date();
    const defaultStart = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 5, 1));
    const startDate = req.query.startDate ? new Date(req.query.startDate) : defaultStart;
    const endDate = req.query.endDate ? new Date(req.query.endDate) : now;

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({ message: 'Fechas inválidas. Usa formato YYYY-MM-DD.' });
    }
    if (startDate > endDate) {
      return res.status(400).json({ message: 'startDate no puede ser posterior a endDate.' });
    }

    // El límite pasa a ser el inicio del día siguiente, para incluir todo el último día
    const endExclusive = new Date(endDate);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

    const data = await getEvolution(userId, startDate, endExclusive, groupBy);
    res.json({
      groupBy,
      startDate: startDate.toISOString().slice(0, 10),
      endDate: endDate.toISOString().slice(0, 10), // aquí se queda endDate: es lo que se le muestra al usuario
      data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al obtener la evolución de ingresos y gastos.' });
  }
}