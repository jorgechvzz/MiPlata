import { Router } from 'express';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { listSuggestions } from '../controllers/suggestion.controller.js';

const router = Router();

router.use(verifyToken);
router.get('/', listSuggestions);

export default router;