import { listCategories } from '../services/category.service.js';

export async function getCategories(req, res) {
  try {
    const { type } = req.query;
    if (type && !['INCOME', 'EXPENSE'].includes(type)) {
      return res.status(400).json({ error: 'El tipo debe ser INCOME o EXPENSE' });
    }

    const categories = await listCategories(req.user.userId, type);
    return res.status(200).json({ categories });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Error al obtener las categorías' });
  }
}