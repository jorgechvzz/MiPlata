import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { monthlyHistory, rangeTransactions } from '../controllers/report.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/monthly-history', monthlyHistory);
router.get('/transactions', rangeTransactions);

export default router;