import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { getCategories } from '../controllers/category.controller.js';

const router = Router();

router.get('/', verifyToken, getCategories);

export default router;