import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { monthlySummary,expensesByCategory, evolution} from '../controllers/dashboard.controller.js';

const router = Router();

router.get('/summary', verifyToken, monthlySummary);
router.get('/expenses-by-category', verifyToken, expensesByCategory);
router.get('/evolution', verifyToken, evolution);

export default router;