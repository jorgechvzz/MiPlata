import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { registerIncome, registerExpense, listTransactions, editTransaction,removeTransaction } from '../controllers/transaction.controller.js';

const router = Router();

router.post('/income', verifyToken, registerIncome);
router.post('/expense', verifyToken, registerExpense);
router.get('/', verifyToken, listTransactions);
router.put('/:id',verifyToken,editTransaction);
router.delete('/:id',verifyToken,removeTransaction);

export default router;