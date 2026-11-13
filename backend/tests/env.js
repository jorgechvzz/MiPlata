// Carga .env.test ANTES de que se importe cualquier módulo del backend
// (db.js lee DATABASE_URL al importarse) y se asegura de que apunte a una base de PRUEBAS.
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const envPath = fileURLToPath(new URL('../.env.test', import.meta.url));
const result = dotenv.config({ path: envPath, override: true, quiet: true });
if (result.error) {
  throw new Error(`No se pudo leer ${envPath}. Crea el archivo .env.test (ver el plan, HU-6.2).`);
}

let dbName = '';
try {
  dbName = new URL(process.env.DATABASE_URL).pathname.replace('/', '');
} catch {
  throw new Error('DATABASE_URL de .env.test no existe o no es una URL válida.');
}

// Las pruebas vacían las tablas: nunca deben correr contra finanzas_db.
if (!dbName.toLowerCase().includes('test')) {
  throw new Error(
    `Las pruebas borran datos y solo pueden correr contra una base cuyo nombre contenga "test" ` +
      `(la actual es "${dbName}"). Revisa DATABASE_URL en .env.test.`,
  );
}