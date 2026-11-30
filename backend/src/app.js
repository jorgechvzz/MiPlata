import express from 'express';
import cors from 'cors';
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
// En producción solo se acepta el frontend desplegado (FRONTEND_URL); si la variable falta,
// se bloquea todo en vez de abrirlo a cualquiera. Fuera de producción se permite cualquier
// origen, así se puede probar desde el celular con la IP de la PC.
const allowedOrigins = [process.env.FRONTEND_URL]
  .filter(Boolean)
  .map((url) => url.replace(/\/$/, ''));
app.use(cors({ origin: process.env.NODE_ENV === 'production' ? allowedOrigins : true }));
app.use(express.json());

// 2. Rutas
app.get('/', (req, res) => { res.json({ mensaje: 'Servidor funcionando 🚀' }); });
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/suggestions', suggestionRoutes);
app.use('/api/savings-goals', savingsRoutes);
app.use('/api/reports', reportRoutes);

export default app;