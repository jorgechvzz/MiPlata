import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute() {
  const { loading, isAuthenticated, emailVerified, profileRequired, user, logout } = useAuth();

  if (loading) return <p className="p-6 text-slate-600">Cargando...</p>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!emailVerified) return <Navigate to="/verify-email" replace />;
  if (profileRequired) return <Navigate to="/complete-profile" replace />;

  // Correo verificado y con perfil, pero no se pudo cargar (por ejemplo, sin conexión)
  if (!user) {
    return (
      <div className="p-6 max-w-md mx-auto space-y-4 text-center">
        <p className="text-slate-700">No pudimos cargar tu perfil. Revisa tu conexión e inténtalo de nuevo.</p>
        <button onClick={() => window.location.reload()}
          className="w-full bg-slate-800 text-white py-2 rounded hover:bg-slate-700">
          Reintentar
        </button>
        <button onClick={logout} className="text-slate-600 underline text-sm">
          Cerrar sesión
        </button>
      </div>
    );
  }

  return <Outlet />;
}