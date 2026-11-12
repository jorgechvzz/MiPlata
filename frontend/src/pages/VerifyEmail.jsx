import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState(token ? 'loading' : 'error');
  const [message, setMessage] = useState(token ? '' : 'El enlace de verificación no es válido.');
  const alreadyCalled = useRef(false);

  useEffect(() => {
    // En desarrollo, React StrictMode ejecuta este efecto dos veces. El token es de
    // un solo uso, así que sin este guard la segunda llamada fallaría con "token inválido".
    if (!token || alreadyCalled.current) return;
    alreadyCalled.current = true;

    apiFetch(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then((data) => {
        setStatus('success');
        setMessage(data?.message || 'Cuenta verificada correctamente');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message);
      });
  }, [token]);

  return (
    <AuthLayout>
      <div className="bg-white p-6 sm:p-8 rounded-lg shadow-md w-full max-w-sm space-y-4 text-center">
        <h1 className="text-2xl font-bold text-slate-800">Verificación de cuenta</h1>

        {status === 'loading' && <p className="text-slate-600">Verificando tu cuenta...</p>}

        {status === 'success' && (
          <>
            <p className="text-sm text-green-700 bg-green-50 p-2 rounded">{message}</p>
            <Link to="/login"
              className="block w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700">
              Iniciar sesión
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{message}</p>
            <Link to="/login" className="text-slate-600 underline text-sm">Volver al login</Link>
          </>
        )}
      </div>
    </AuthLayout>
  );
}