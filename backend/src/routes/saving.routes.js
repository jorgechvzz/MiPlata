import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { getProgress, saveGoal, removeGoal } from '../controllers/saving.controller.js';

const router = Router();

router.use(verifyToken);

router.get('/', getProgress);
router.put('/', saveGoal);
router.delete('/:id', removeGoal);

export default router;