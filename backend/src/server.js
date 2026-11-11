import "dotenv/config"; 
import express from "express";
import cors from 'cors'; 
import authRoutes from './routes/auth.routes.js';
import transactionRoutes from './routes/transaction.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import categoryRoutes from './routes/category.routes.js';
import budgetRoutes from './routes/budget.routes.js';
import suggestionRoutes from './routes/suggestion.routes.js';
import savingsRoutes from './routes/saving.routes.js';
import reportRoutes from './routes/report.routes.js'


const app = express(); 
// 1. Middlewares globales: SIEMPRE antes de las rutas
app.use(cors());
app.use(express.json());

// 2. Rutas
app.get("/", (req, res) => { res.json({ mensaje: "Servidor funcionando 🚀" }); });
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/suggestions', suggestionRoutes);
app.use('/api/savings-goals', savingsRoutes);
app.use('/api/reports', reportRoutes);
// 3. Arranque del servidor

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
