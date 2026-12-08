import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { auth } from '../firebase.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { errorMessage } from '../utils/firebaseErrors.js';

const CHECK_EVERY_MS = 5000;   // revisa cada 5 segundos si ya verificó desde el correo
const RESEND_COOLDOWN_S = 60;  // evita reenvíos seguidos

export default function VerifyEmail() {
  const { loading, isAuthenticated, emailVerified, refreshSession, logout } = useAuth();
  const navigate = useNavigate();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Correo verificado: entrar a la app
  useEffect(() => {
    if (!loading && isAuthenticated && emailVerified) {
      navigate('/', { replace: true });
    }
  }, [loading, isAuthenticated, emailVerified, navigate]);

  // Revisión automática mientras el correo no esté verificado
  useEffect(() => {
    if (!isAuthenticated || emailVerified) return;
    const id = setInterval(() => {
      refreshSession().catch(() => {});
    }, CHECK_EVERY_MS);
    return () => clearInterval(id);
  }, [isAuthenticated, emailVerified, refreshSession]);

  // Cuenta regresiva del botón de reenvío
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function handleCheck() {
    setError('');
    setNotice('');
    setChecking(true);
    try {
      const verified = await refreshSession();
      if (!verified) {
        setNotice('Todavía no detectamos la verificación. Abre el enlace del correo y vuelve a intentarlo.');
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setChecking(false);
    }
  }

  async function handleResend() {
    setError('');
    setNotice('');
    try {
      await sendEmailVerification(auth.currentUser, {
        url: `${window.location.origin}/verify-email`,
      });
      setNotice('Te enviamos un nuevo correo. Revisa también la carpeta de spam.');
      setCooldown(RESEND_COOLDOWN_S);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  if (loading) {
    return <AuthLayout><p className="text-slate-600">Cargando...</p></AuthLayout>;
  }

  // Sin sesión activa (por ejemplo, el enlace se abrió en otro navegador)
  if (!isAuthenticated) {
    return (
      <AuthLayout>
        <div className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4 text-center">
          <h1 className="text-2xl font-bold text-slate-800">Verificación de cuenta</h1>
          <p className="text-sm text-slate-600">
            Inicia sesión para continuar. Si ya verificaste tu correo, entrarás directamente.
          </p>
          <Link to="/login"
            className="block w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700">
            Iniciar sesión
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4 text-center">
        <h1 className="text-2xl font-bold text-slate-800">Verifica tu correo</h1>

        <p className="text-sm text-slate-600">
          Enviamos un enlace de verificación a <strong>{auth.currentUser?.email}</strong>.
          Ábrelo y vuelve a esta pantalla; la app detectará la verificación sola.
        </p>

        {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
        {notice && <p className="text-sm text-amber-800 bg-amber-50 p-2 rounded">{notice}</p>}

        <button type="button" onClick={handleCheck} disabled={checking}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700 disabled:opacity-50">
          {checking ? 'Revisando...' : 'Ya verifiqué mi correo'}
        </button>

        <button type="button" onClick={handleResend} disabled={cooldown > 0}
          className="w-full border border-slate-300 text-slate-700 py-2 rounded hover:bg-slate-50 disabled:opacity-50">
          {cooldown > 0 ? `Reenviar en ${cooldown} s` : 'Reenviar correo'}
        </button>

        <button type="button" onClick={handleLogout} className="text-slate-600 underline text-sm">
          Cerrar sesión
        </button>
      </div>
    </AuthLayout>
  );
}