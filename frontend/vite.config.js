import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // En desarrollo, las peticiones a /api se envían al backend local.
    // El navegador solo habla con el puerto 5173, así que no hace falta CORS
    // y también funciona desde el celular.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})