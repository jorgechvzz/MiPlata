import { vi, beforeAll, beforeEach, afterAll } from 'vitest';
import prisma from '../src/config/db.js';

// Firebase simulado: las pruebas no llaman a Google (ver tests/fakeFirebase.js).
vi.mock('../src/config/firebase.js', async () => {
  const { fakeVerifyFirebaseToken } = await import('./fakeFirebase.js');
  return { verifyFirebaseToken: vi.fn(fakeVerifyFirebaseToken) };
});

// Vacía todas las tablas (menos el historial de migraciones) para que cada prueba parta de cero.
async function resetDb() {
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

beforeAll(() => {
  // Los controladores registran en consola cada error esperado (404, 403...).
  // Se silencia para que la salida sea legible; quita esta línea si necesitas depurar.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});