import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { monthlyHistory, rangeTransactions, savingsVsGoal } from '../controllers/report.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/monthly-history', monthlyHistory);
router.get('/transactions', rangeTransactions);
router.get('/monthly-history', monthlyHistory);
router.get('/transactions', rangeTransactions);
router.get('/savings-vs-goal', savingsVsGoal);
export default router;