import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const linkClass = ({ isActive }) =>
  `text-sm px-3 py-1 rounded ${isActive ? 'bg-slate-600' : 'hover:bg-slate-700'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <nav className="flex items-center justify-between px-6 py-4 bg-slate-800 text-white">
      <div className="flex items-center gap-6">
        <span className="font-semibold">Gestor de Finanzas</span>
        <div className="flex gap-1">
          <NavLink to="/" end className={linkClass}>Dashboard</NavLink>
          <NavLink to="/transactions" className={linkClass}>Movimientos</NavLink>
          <NavLink to="/budgets" className={linkClass}>Presupuestos</NavLink>
          <NavLink to="/savings" className={linkClass}>Ahorro</NavLink>
          <NavLink to="/reports" className={linkClass}>Reportes</NavLink>        
          
        </div>
      </div>
      <div className="flex items-center gap-4">
        {user?.name && <span className="text-sm">Hola, {user.name}</span>}
        <button onClick={handleLogout}
          className="text-sm bg-slate-600 hover:bg-slate-500 px-3 py-1 rounded">
          Cerrar sesión
        </button>
      </div>
    </nav>
  );
}