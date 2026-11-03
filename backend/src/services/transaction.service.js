import prisma from '../config/db.js';
import { capitalizeFirst } from '../utils/text.js';

export async function createTransaction({ userId, categoryId, type, amount, description, date }) {
  // La categoría debe existir y ser del mismo tipo que la transacción
  // (no tiene sentido registrar un "ingreso" en la categoría "Comida")
  const category = await prisma.category.findUnique({ where: { id: categoryId } });

  if (!category || (category.userId && category.userId !== userId)) {
    const error = new Error('La categoría indicada no existe.');
    error.status = 404;
    throw error;
  }

  if (category.type !== type) {
    const error = new Error(`La categoría "${category.name}" no es de tipo ${type}.`);
    error.status = 400;
    throw error;
  }

  return prisma.transaction.create({
    data: {
      userId,
      categoryId,
      type,
      amount,
      description: capitalizeFirst(description),
      date: new Date(date),
    },
    include: { category: true },
  });
}

export async function getTransactions({ userId, type }) {
  return prisma.transaction.findMany({
    where: {
      userId,
      ...(type && { type }), // solo filtra por type si se envió
    },
    orderBy: { date: 'desc' },
    include: { category: true },
  });
}

export async function updateTransaction({ id, userId, categoryId, amount, description, date }) {
  const existing = await prisma.transaction.findUnique({ where: { id } });

  if (!existing) {
    const error = new Error('La transacción no existe.');
    error.status = 404;
    throw error;
  }

  if (existing.userId !== userId) {
    const error = new Error('No tienes permiso para modificar esta transacción.');
    error.status = 403;
    throw error;
  }

  // Si mandan una categoría nueva, validamos que exista y sea del mismo type que la transacción original
  // (no dejamos cambiar el type aquí — cambiar un "gasto" a "ingreso" es más bien crear uno nuevo)
  let category = null;
  if (categoryId) {
    category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category || (category.userId && category.userId !== userId)) {
      const error = new Error('La categoría indicada no existe.');
      error.status = 404;
      throw error;
    }
    if (category.type !== existing.type) {
      const error = new Error(`La categoría "${category.name}" no es de tipo ${existing.type}.`);
      error.status = 400;
      throw error;
    }
  }

  return prisma.transaction.update({
    where: { id },
    data: {
      ...(categoryId && { categoryId }),
      ...(amount !== undefined && { amount }),
      ...(description !== undefined && { description: capitalizeFirst(description) }),
      ...(date && { date: new Date(date) }),
    },
    include: { category: true },
  });
}

export async function deleteTransaction({ id, userId }) {
  const existing = await prisma.transaction.findUnique({ where: { id } });

  if (!existing) {
    const error = new Error('La transacción no existe.');
    error.status = 404;
    throw error;
  }

  if (existing.userId !== userId) {
    const error = new Error('No tienes permiso para eliminar esta transacción.');
    error.status = 403;
    throw error;
  }

  return prisma.transaction.delete({ where: { id } });
}