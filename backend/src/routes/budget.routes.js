import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { listBudgets, saveBudget, removeBudget } from '../controllers/budget.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/', listBudgets);
router.put('/', saveBudget);
router.delete('/:id', removeBudget);

export default router;