import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    // env.js va primero: carga .env.test antes de importar cualquier módulo del backend
    setupFiles: ['./tests/env.js', './tests/setup.js'],
    // Todas las pruebas comparten una sola base de datos y la vacían entre pruebas,
    // así que los archivos no pueden correr en paralelo.
    fileParallelism: false,
    clearMocks: true,
    testTimeout: 15000,
    // El cliente de Prisma generado se carga con Node (igual que en producción)
    server: { deps: { external: [/generated\/prisma/] } },
  },
});