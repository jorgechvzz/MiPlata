import { createTransaction, getTransactions, updateTransaction, deleteTransaction } from '../services/transaction.service.js';

const MAX_AMOUNT = 99999999.99; // coincide con Decimal(10,2)
const MAX_DESCRIPTION_LENGTH = 255;

// Valida solo los campos que lleguen (así sirve también para editar)
function validateFields({ categoryId, amount, description, date }) {
    // Las categorías de la semilla tienen ids legibles (p. ej. "seed-comida"), no UUID.
  // Aquí solo validamos tipo y largo; si la categoría no existe, el servicio responde 404.
  if (categoryId !== undefined && (typeof categoryId !== 'string' || categoryId.length === 0 || categoryId.length > 100)) {
    return 'categoryId no es válido.';
  }

  if (amount !== undefined) {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return 'amount debe ser un número mayor a 0.';
    if (n > MAX_AMOUNT) return 'amount no puede superar 99999999.99.';
    if (!/^\d+(\.\d{1,2})?$/.test(String(amount))) return 'amount admite como máximo 2 decimales.';
  }

  if (description !== undefined && description !== null) {
    if (typeof description !== 'string' || description.length > MAX_DESCRIPTION_LENGTH) {
      return `description debe ser texto de hasta ${MAX_DESCRIPTION_LENGTH} caracteres.`;
    }
  }

  if (date !== undefined && Number.isNaN(new Date(date).getTime())) {
    return 'date no es una fecha válida (usa el formato YYYY-MM-DD).';
  }

  return null;
}

export async function registerIncome(req, res) {
  try {
    const { categoryId, amount, description, date } = req.body;

    if (!categoryId || amount === undefined || !date) {
      return res.status(400).json({ message: 'categoryId, amount y date son obligatorios.' });
    }

    const validationError = validateFields({ categoryId, amount, description, date });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const transaction = await createTransaction({
      userId: req.user.userId,
      categoryId,
      type: 'INCOME',
      amount,
      description,
      date,
    });

    return res.status(201).json({ message: 'Ingreso registrado correctamente.', transaction });
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || 'Error al registrar el ingreso.' });
  }
}

export async function registerExpense(req, res) {
  try {
    const { categoryId, amount, description, date } = req.body;

    if (!categoryId || amount === undefined || !date) {
      return res.status(400).json({ message: 'categoryId, amount y date son obligatorios.' });
    }

    const validationError = validateFields({ categoryId, amount, description, date });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const transaction = await createTransaction({
      userId: req.user.userId,
      categoryId,
      type: 'EXPENSE',
      amount,
      description,
      date,
    });

    return res.status(201).json({ message: 'Gasto registrado correctamente.', transaction });
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || 'Error al registrar el gasto.' });
  }
}

export async function listTransactions(req, res) {
  try {
    const { type } = req.query; // ?type=INCOME o ?type=EXPENSE (opcional)

    if (type && !['INCOME', 'EXPENSE'].includes(type)) {
      return res.status(400).json({ message: 'type debe ser INCOME o EXPENSE.' });
    }

    const transactions = await getTransactions({ userId: req.user.userId, type });

    return res.status(200).json({ transactions });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Error al obtener las transacciones.' });
  }
}

export async function editTransaction(req, res) {
  try {
    const { id } = req.params;
    const { categoryId, amount, description, date } = req.body;

    const validationError = validateFields({ categoryId, amount, description, date });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const transaction = await updateTransaction({
      id,
      userId: req.user.userId,
      categoryId,
      amount,
      description,
      date,
    });

    return res.status(200).json({ message: 'Transacción actualizada correctamente.', transaction });
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || 'Error al actualizar la transacción.' });
  }
}

export async function removeTransaction(req, res) {
  try {
    const { id } = req.params;

    await deleteTransaction({ id, userId: req.user.userId });

    return res.status(200).json({ message: 'Transacción eliminada correctamente.' });
  } catch (error) {
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || 'Error al eliminar la transacción.' });
  }
}