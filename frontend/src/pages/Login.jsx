import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { errorMessage } from '../utils/firebaseErrors.js';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, loading, isAuthenticated, emailVerified, sessionExpired } = useAuth();
  const navigate = useNavigate();

  // Si ya hay sesión (recién iniciada o abierta antes), redirigir según el estado del correo.
  // Se espera a `loading` para no decidir antes de tener el perfil.
  useEffect(() => {
    if (loading || !isAuthenticated) return;
    navigate(emailVerified ? '/' : '/verify-email', { replace: true });
  }, [loading, isAuthenticated, emailVerified, navigate]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      // No navegamos aquí: el efecto de arriba redirige cuando el contexto se actualiza
      await login(form.email.trim(), form.password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Iniciar sesión</h1>

        {sessionExpired && (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded">
            ⏱ Tu sesión expiró. Ingresa de nuevo para continuar.
          </p>
        )}

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

        <input name="email" type="email" placeholder="Correo" required
          value={form.email} onChange={handleChange}
          className="w-full border border-slate-300 rounded px-3 py-2" />
        <input name="password" type="password" placeholder="Contraseña" required
          value={form.password} onChange={handleChange}
          className="w-full border border-slate-300 rounded px-3 py-2" />

        <button type="submit" disabled={submitting}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
          {submitting ? 'Ingresando...' : 'Ingresar'}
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