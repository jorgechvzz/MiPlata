import { upsertBudget, getBudgetsWithProgress, deleteBudget } from '../services/budget.service.js';

const MAX_AMOUNT = 99999999.99; // límite de Decimal(10,2)

function isValidMonthYear(month, year) {
  return Number.isInteger(month) && month >= 1 && month <= 12 &&
         Number.isInteger(year) && year >= 2000 && year <= 2100;
}

function handleError(res, error, fallbackMessage) {
  if (error.status) return res.status(error.status).json({ message: error.message });
  console.error(error);
  return res.status(500).json({ message: fallbackMessage });
}

export async function listBudgets(req, res) {
  try {
    const now = new Date();
    const month = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;
    const year = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();

    if (!isValidMonthYear(month, year)) {
      return res.status(400).json({ message: 'Mes o año inválido.' });
    }

    const data = await getBudgetsWithProgress(req.user.userId, month, year);
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Error al obtener los presupuestos.');
  }
}

// Crea el presupuesto de una categoría para un mes, o lo actualiza si ya existe.
export async function saveBudget(req, res) {
  try {
    const { categoryId } = req.body;
    const amountLimit = Number(req.body.amountLimit);
    const month = Number(req.body.month);
    const year = Number(req.body.year);

    if (typeof categoryId !== 'string' || !categoryId) {
      return res.status(400).json({ message: 'La categoría es obligatoria.' });
    }
    if (!Number.isFinite(amountLimit) || amountLimit <= 0 || amountLimit > MAX_AMOUNT) {
      return res.status(400).json({ message: 'El monto debe ser un número mayor a 0.' });
    }
    if (!isValidMonthYear(month, year)) {
      return res.status(400).json({ message: 'Mes o año inválido.' });
    }

    const budget = await upsertBudget(req.user.userId, {
      categoryId,
      amountLimit: amountLimit.toFixed(2),
      month,
      year,
    });
    res.json(budget);
  } catch (error) {
    handleError(res, error, 'Error al guardar el presupuesto.');
  }
}

export async function removeBudget(req, res) {
  try {
    await deleteBudget(req.user.userId, req.params.id);
    res.json({ message: 'Presupuesto eliminado.' });
  } catch (error) {
    handleError(res, error, 'Error al eliminar el presupuesto.');
  }
}