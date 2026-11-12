import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/forgot-password', { method: 'POST', body: { email } });
      setMessage(data?.message || 'Si el correo está registrado, recibirás un código de recuperación.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Recuperar contraseña</h1>
        <p className="text-sm text-slate-600">Te enviaremos un enlace y un código a tu correo.</p>

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
        {message && <p className="text-sm text-green-700 bg-green-50 p-2 rounded">{message}</p>}

        <input type="email" placeholder="Correo" required value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border border-slate-300 rounded px-3 py-2" />

        <button type="submit" disabled={loading}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
          {loading ? 'Enviando...' : 'Enviar código'}
        </button>

        <p className="text-sm text-center text-slate-600">
          ¿Ya tienes el código? <Link to="/reset-password" className="text-slate-800 font-medium underline">Ingrésalo aquí</Link>
        </p>
        <p className="text-sm text-center">
          <Link to="/login" className="text-slate-600 underline">Volver al login</Link>
        </p>
      </form>
    </AuthLayout>
  );
}