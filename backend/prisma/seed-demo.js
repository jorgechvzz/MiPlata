import 'dotenv/config';
import prisma from '../src/config/db.js';

const email = process.argv[2];
const clean = process.argv.includes('--clean');

const rand = (min, max) => Math.round((Math.random() * (max - min) + min) * 100) / 100;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

async function main() {
  if (!email) {
    console.error('Uso: node prisma/seed-demo.js tu@correo.com [--clean]');
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`No existe un usuario con el correo ${email}`);
    return;
  }

  if (clean) {
    const { count } = await prisma.transaction.deleteMany({
      where: { userId: user.id, description: { startsWith: 'DEMO' } },
    });
    console.log(`Se eliminaron ${count} transacciones demo.`);
    return;
  }

  const categories = await prisma.category.findMany({
    where: { OR: [{ userId: null }, { userId: user.id }] },
  });
  const incomeCats = categories.filter((c) => c.type === 'INCOME');
  const expenseCats = categories.filter((c) => c.type === 'EXPENSE');

  if (!incomeCats.length || !expenseCats.length) {
    console.error('No hay categorías. Corre primero el seed de categorías (prisma/seed.js).');
    return;
  }

  const today = new Date();
  const rows = [];

  for (let i = 5; i >= 0; i--) {
    const ref = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const y = ref.getFullYear();
    const m = ref.getMonth();
    const maxDay = i === 0 ? today.getDate() : 28; // en el mes actual no pasamos de hoy
    const makeDate = (day) => new Date(Date.UTC(y, m, day, 12));

    rows.push({
      userId: user.id,
      categoryId: pick(incomeCats).id,
      type: 'INCOME',
      amount: rand(1500, 2500),
      description: 'DEMO ingreso',
      date: makeDate(1),
    });

    const expenseCount = 6 + Math.floor(Math.random() * 5);
    for (let j = 0; j < expenseCount; j++) {
      rows.push({
        userId: user.id,
        categoryId: pick(expenseCats).id,
        type: 'EXPENSE',
        amount: rand(15, 300),
        description: 'DEMO gasto',
        date: makeDate(1 + Math.floor(Math.random() * maxDay)),
      });
    }
  }

  await prisma.transaction.createMany({ data: rows });
  console.log(`Se crearon ${rows.length} transacciones demo para ${email}.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());