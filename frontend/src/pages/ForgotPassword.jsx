import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase.js';
import AuthLayout from '../components/AuthLayout.jsx';
import { errorMessage } from '../utils/firebaseErrors.js';

const RESEND_COOLDOWN_S = 60;

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // El enlace del correo abre la página de Firebase para elegir la nueva contraseña.
      // Al terminar, Firebase redirige a /login de esta misma app.
      await sendPasswordResetEmail(auth, email.trim(), {
        url: `${window.location.origin}/login`,
      });
      setSent(true);
      setCooldown(RESEND_COOLDOWN_S);
    } catch (err) {
      // Firebase con protección de enumeración no revela si el correo existe.
      // Solo mostramos errores de formato o de conexión.
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Recuperar contraseña</h1>

        {!sent && (
          <p className="text-sm text-slate-600">
            Escribe tu correo y te enviaremos un enlace para crear una nueva contraseña.
          </p>
        )}

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

        {sent && (
          <p className="text-sm text-green-700 bg-green-50 p-2 rounded">
            Si el correo está registrado, recibirás un enlace en unos minutos. Revisa también la carpeta de spam.
          </p>
        )}

        {!sent && (
          <>
            <input type="email" placeholder="Correo" required value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-2" />

            <button type="submit" disabled={loading}
              className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
              {loading ? 'Enviando...' : 'Enviar enlace'}
            </button>
          </>
        )}

        {sent && (
          <button type="submit" disabled={loading || cooldown > 0}
            className="w-full border border-slate-300 text-slate-700 py-2 rounded hover:bg-slate-50 disabled:opacity-50">
            {cooldown > 0 ? `Reenviar en ${cooldown} s` : loading ? 'Enviando...' : 'Reenviar enlace'}
          </button>
        )}

        <p className="text-sm text-center">
          <Link to="/login" className="text-slate-600 underline">Volver al login</Link>
        </p>
      </form>
    </AuthLayout>
  );
}