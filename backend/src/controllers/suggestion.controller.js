import { getSuggestions } from '../services/suggestion.service.js';

export async function listSuggestions(req, res) {
  try {
    const now = new Date();
    const month = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;
    const year = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();

    const isValid =
      Number.isInteger(month) && month >= 1 && month <= 12 &&
      Number.isInteger(year) && year >= 2000 && year <= 2100;
    if (!isValid) {
      return res.status(400).json({ message: 'Mes o año inválido.' });
    }

    const data = await getSuggestions(req.user.userId, month, year, now);
    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al generar las sugerencias.' });
  }
}