import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', { method: 'POST', body: form });
      login(data.token, data.user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Iniciar sesión</h1>

        {sessionExpired && (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded">
            ⏱ Se acabó el tiempo de inicio de sesión. Ingresa de nuevo para continuar.
          </p>
        )}

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

        <input name="email" type="email" placeholder="Correo" required
          value={form.email} onChange={handleChange}
          className="w-full border border-slate-300 rounded px-3 py-2" />
        <input name="password" type="password" placeholder="Contraseña" required
          value={form.password} onChange={handleChange}
          className="w-full border border-slate-300 rounded px-3 py-2" />

        <button type="submit" disabled={loading}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
          {loading ? 'Ingresando...' : 'Ingresar'}
        </button>

        <p className="text-sm text-right">
          <Link to="/forgot-password" className="text-slate-600 underline">¿Olvidaste tu contraseña?</Link>
        </p>

        <p className="text-sm text-center text-slate-600">
          ¿No tienes cuenta? <Link to="/register" className="text-slate-800 font-medium underline">Regístrate</Link>
        </p>
      </form>
    </AuthLayout>
  );
}