import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { auth } from '../firebase.js';
import { apiFetch } from '../api/client.js';
import FormInput from '../components/FormInput.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { nameError, passwordError, confirmPasswordError } from '../utils/validators.js';
import { errorMessage } from '../utils/firebaseErrors.js';

const OCCUPATIONS = [
  { value: 'STUDENT', label: 'Estudiante' },
  { value: 'PART_TIME', label: 'Trabajador part time' },
  { value: 'FULL_TIME', label: 'Trabajador full time' },
  { value: 'OTHER', label: 'Otros' },
];

export default function Register() {
  const [form, setForm] = useState({
    name: '', lastName: '', email: '', location: '',
    occupation: '', occupationOther: '',
    password: '', confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const errors = {
    name: nameError(form.name),
    lastName: nameError(form.lastName),
    password: passwordError(form.password),
    confirmPassword: confirmPasswordError(form.password, form.confirmPassword),
  };
  const hasErrors = Object.values(errors).some(Boolean);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (hasErrors) return;

    setLoading(true);
    try {
      // 1. Cuenta en Firebase (esto también inicia sesión con esa cuenta)
      const credential = await createUserWithEmailAndPassword(
        auth,
        form.email.trim(),
        form.password,
      );

      // 2. Correo de verificación; el enlace vuelve a /verify-email de esta misma app
      await sendEmailVerification(credential.user, {
        url: `${window.location.origin}/verify-email`,
      });

      // 3. Perfil en PostgreSQL. Si falla, no bloqueamos el registro: después de verificar
      // el correo, la app pedirá completarlo en /complete-profile.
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
      } catch (profileErr) {
        console.error('Perfil pendiente de completar:', profileErr);
      }

      // 4. Pantalla «revisa tu correo». No hace falta iniciar sesión de nuevo.
      navigate('/verify-email', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Crear cuenta</h1>

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

        <div className="grid grid-cols-2 gap-3 items-start">
          <FormInput name="name" type="text" placeholder="Nombre" required
            value={form.name} onChange={handleChange} error={errors.name} />
          <FormInput name="lastName" type="text" placeholder="Apellido" required
            value={form.lastName} onChange={handleChange} error={errors.lastName} />
        </div>

        <FormInput name="email" type="email" placeholder="Correo" required
          value={form.email} onChange={handleChange} />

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

        <FormInput name="password" type="password" placeholder="Contraseña" required
          value={form.password} onChange={handleChange}
          hint="Mínimo 8 caracteres." error={errors.password} />

        <FormInput name="confirmPassword" type="password" placeholder="Confirmar contraseña" required
          value={form.confirmPassword} onChange={handleChange} error={errors.confirmPassword} />

        <button type="submit" disabled={loading || hasErrors}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
          {loading ? 'Creando...' : 'Registrarme'}
        </button>

        <p className="text-sm text-center text-slate-600">
          ¿Ya tienes cuenta? <Link to="/login" className="text-slate-800 font-medium underline">Inicia sesión</Link>
        </p>
      </form>
    </AuthLayout>
  );
}