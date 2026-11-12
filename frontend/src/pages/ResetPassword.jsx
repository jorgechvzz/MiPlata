import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import FormInput from '../components/FormInput.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { passwordError, confirmPasswordError } from '../utils/validators.js';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    token: searchParams.get('token') || '',
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const errors = {
    newPassword: passwordError(form.newPassword),
    confirmPassword: confirmPasswordError(form.newPassword, form.confirmPassword),
  };
  const hasErrors = Object.values(errors).some(Boolean);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (hasErrors) return;

    setLoading(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: { token: form.token.trim(), newPassword: form.newPassword },
      });
      setSuccess('Contraseña actualizada. Redirigiendo al login...');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Nueva contraseña</h1>

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
        {success && <p className="text-sm text-green-700 bg-green-50 p-2 rounded">{success}</p>}

        <FormInput name="token" type="text" placeholder="Código recibido por correo" required
          value={form.token} onChange={handleChange} />

        <FormInput name="newPassword" type="password" placeholder="Nueva contraseña" required
          value={form.newPassword} onChange={handleChange}
          hint="Mínimo 8 caracteres." error={errors.newPassword} />

        <FormInput name="confirmPassword" type="password" placeholder="Confirmar nueva contraseña" required
          value={form.confirmPassword} onChange={handleChange} error={errors.confirmPassword} />

        <button type="submit" disabled={loading || hasErrors}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
          {loading ? 'Guardando...' : 'Cambiar contraseña'}
        </button>

        <p className="text-sm text-center">
          <Link to="/login" className="text-slate-600 underline">Volver al login</Link>
        </p>
      </form>
    </AuthLayout>
  );
}