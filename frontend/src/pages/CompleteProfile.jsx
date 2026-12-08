import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../api/client.js';
import FormInput from '../components/FormInput.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { nameError } from '../utils/validators.js';
import { errorMessage } from '../utils/firebaseErrors.js';

const OCCUPATIONS = [
  { value: 'STUDENT', label: 'Estudiante' },
  { value: 'PART_TIME', label: 'Trabajador part time' },
  { value: 'FULL_TIME', label: 'Trabajador full time' },
  { value: 'OTHER', label: 'Otros' },
];

export default function CompleteProfile() {
  const { loading, isAuthenticated, emailVerified, user, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', lastName: '', location: '', occupation: '', occupationOther: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Esta pantalla solo aplica con sesión, correo verificado y sin perfil
  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) navigate('/login', { replace: true });
    else if (!emailVerified) navigate('/verify-email', { replace: true });
    else if (user) navigate('/', { replace: true });
  }, [loading, isAuthenticated, emailVerified, user, navigate]);

  const errors = {
    name: nameError(form.name),
    lastName: nameError(form.lastName),
  };
  const hasErrors =
    Object.values(errors).some(Boolean) ||
    !form.location.trim() ||
    !form.occupation ||
    (form.occupation === 'OTHER' && !form.occupationOther.trim());

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (hasErrors) return;

    setSubmitting(true);
    try {
      await apiFetch('/auth/profile', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          lastName: form.lastName.trim(),
          location: form.location.trim(),
          occupation: form.occupation,
          occupationOther: form.occupation === 'OTHER' ? form.occupationOther.trim() : '',
        },
      });
      await refreshProfile();
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !isAuthenticated || !emailVerified) {
    return <AuthLayout><p className="text-slate-600">Cargando...</p></AuthLayout>;
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Completa tu perfil</h1>
        <p className="text-sm text-slate-600">
          Tu correo ya está verificado. Antes de entrar, necesitamos unos datos para tu cuenta.
        </p>

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

        <div className="grid grid-cols-2 gap-3 items-start">
          <FormInput name="name" type="text" placeholder="Nombre" required
            value={form.name} onChange={handleChange} error={errors.name} />
          <FormInput name="lastName" type="text" placeholder="Apellido" required
            value={form.lastName} onChange={handleChange} error={errors.lastName} />
        </div>

        <FormInput name="location" type="text" placeholder="Lugar donde vives (ciudad / país)" required
          value={form.location} onChange={handleChange} hint="Ej: Lima, Perú" />

        <select name="occupation" required value={form.occupation} onChange={handleChange}
          className="w-full border border-slate-300 rounded px-3 py-2">
          <option value="" disabled>¿A qué te dedicas?</option>
          {OCCUPATIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        {form.occupation === 'OTHER' && (
          <FormInput name="occupationOther" type="text" placeholder="Especifica a qué te dedicas" required
            value={form.occupationOther} onChange={handleChange} />
        )}

        <button type="submit" disabled={submitting || hasErrors}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
          {submitting ? 'Guardando...' : 'Guardar y continuar'}
        </button>

        <p className="text-sm text-center">
          <button type="button" onClick={logout} className="text-slate-600 underline">
            Cerrar sesión
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}