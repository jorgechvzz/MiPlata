// dotenv debe cargarse primero: db.js lee DATABASE_URL en el momento de importarse.
import 'dotenv/config';
import app from './app.js';

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});