import express from 'express';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRoutes from './routes/auth.routes.js';
import transactionRoutes from './routes/transaction.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import categoryRoutes from './routes/category.routes.js';
import budgetRoutes from './routes/budget.routes.js';
import suggestionRoutes from './routes/suggestion.routes.js';
import savingsRoutes from './routes/saving.routes.js';
import reportRoutes from './routes/report.routes.js';

// Aquí solo se arma la aplicación (sin abrir el puerto) para que las pruebas
// puedan importarla. El arranque real está en server.js.
const app = express();

// 1. Middlewares globales: SIEMPRE antes de las rutas
app.use(compression());
app.use(express.json());

// 2. API
app.get('/api/health', (req, res) => { res.json({ status: 'ok' }); });
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/suggestions', suggestionRoutes);
app.use('/api/savings-goals', savingsRoutes);
app.use('/api/reports', reportRoutes);

// Cualquier ruta /api que no exista responde JSON, no HTML
app.use('/api', (req, res) => { res.status(404).json({ message: 'Ruta no encontrada.' }); });

// 3. Frontend compilado: solo se activa si existe frontend/dist,
// así las pruebas no dependen de la compilación de React
const distDir = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
const indexFile = path.join(distDir, 'index.html');

if (fs.existsSync(indexFile)) {
  app.use(express.static(distDir, {
    index: false, // la portada la sirve el respaldo SPA, con su propia caché
    setHeaders(res, filePath) {
      if (filePath === indexFile) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        // Los archivos de Vite llevan hash en el nombre: se pueden cachear mucho tiempo
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  }));

  // 4. Respaldo SPA: cualquier GET que no sea de la API devuelve index.html,
  // para que React Router resuelva la ruta al recargar. Express 5 no usa app.get('*'),
  // por eso se usa app.use sin ruta.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile, (err) => {
      if (err) next(err);
    });
  });
}

export default app;