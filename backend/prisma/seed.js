import { PrismaClient } from '../generated/prisma/index.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const categories = [
    { name: 'Salario', type: 'INCOME' },
    { name: 'Freelance', type: 'INCOME' },
    { name: 'Otros ingresos', type: 'INCOME' },
    { name: 'Comida', type: 'EXPENSE' },
    { name: 'Transporte', type: 'EXPENSE' },
    { name: 'Entretenimiento', type: 'EXPENSE' },
    { name: 'Otros gastos', type: 'EXPENSE' },
  ];

  for (const cat of categories) {
    // userId: null → categoría global, disponible para todos los usuarios
    await prisma.category.upsert({
      where: { id: `seed-${cat.name.toLowerCase().replace(/\s/g, '-')}` },
      update: {},
      create: { id: `seed-${cat.name.toLowerCase().replace(/\s/g, '-')}`, ...cat },
    });
  }

  console.log('Categorías sembradas ✅');
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());