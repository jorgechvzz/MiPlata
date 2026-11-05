import { getSavingsProgress, upsertSavingsGoal, deleteSavingsGoal } from '../services/saving.service.js';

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

export async function getProgress(req, res) {
  try {
    const now = new Date();
    const month = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;
    const year = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();

    if (!isValidMonthYear(month, year)) {
      return res.status(400).json({ message: 'Mes o año inválido.' });
    }

    const data = await getSavingsProgress(req.user.userId, month, year);
    res.json(data);
  } catch (error) {
    handleError(res, error, 'Error al obtener la meta de ahorro.');
  }
}

// Crea la meta del mes o la actualiza si ya existe.
export async function saveGoal(req, res) {
  try {
    const targetAmount = Number(req.body.targetAmount);
    const month = Number(req.body.month);
    const year = Number(req.body.year);

    if (!Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount > MAX_AMOUNT) {
      return res.status(400).json({ message: 'La meta debe ser un número mayor a 0.' });
    }
    if (!isValidMonthYear(month, year)) {
      return res.status(400).json({ message: 'Mes o año inválido.' });
    }

    const goal = await upsertSavingsGoal(req.user.userId, {
      targetAmount: targetAmount.toFixed(2),
      month,
      year,
    });
    res.json(goal);
  } catch (error) {
    handleError(res, error, 'Error al guardar la meta de ahorro.');
  }
}

export async function removeGoal(req, res) {
  try {
    await deleteSavingsGoal(req.user.userId, req.params.id);
    res.json({ message: 'Meta eliminada.' });
  } catch (error) {
    handleError(res, error, 'Error al eliminar la meta de ahorro.');
  }
}