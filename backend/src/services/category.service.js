import prisma from '../config/db.js';

export async function listCategories(userId, type) {
  return prisma.category.findMany({
    where: {
      OR: [{ userId: null }, { userId }], // las globales (seed) y las propias del usuario
      ...(type ? { type } : {}),
    },
    orderBy: { name: 'asc' },
  });
}