import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// En móvil los enlaces son más grandes (texto de 16 px y más alto) para que sean
// cómodos de leer y tocar; desde lg vuelven al tamaño compacto de escritorio.
const linkClass = ({ isActive }) =>
  `block text-base lg:text-sm px-3 py-3 lg:py-1 rounded ${isActive ? 'bg-slate-600' : 'hover:bg-slate-700'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const closeButtonRef = useRef(null);

  const closeMenu = () => setOpen(false);

  // Con la barra lateral abierta: foco en la X, sin scroll de fondo,
  // cierre con Escape o si la pantalla pasa a tamaño escritorio.
  useEffect(() => {
    if (!open) return;

    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const desktop = window.matchMedia('(min-width: 1024px)');
    const handleKeyDown = (e) => { if (e.key === 'Escape') setOpen(false); };
    const handleDesktop = (e) => { if (e.matches) setOpen(false); };

    document.addEventListener('keydown', handleKeyDown);
    desktop.addEventListener('change', handleDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      desktop.removeEventListener('change', handleDesktop);
    };
  }, [open]);

  async function handleLogout() {
    closeMenu();
    await logout(); // primero cierra la sesión en Firebase
    navigate('/login');
  }

  return (
    <nav className="bg-slate-800 text-white lg:flex lg:items-center lg:justify-between lg:px-6">
      {/* Barra superior: botón de menú (solo móvil/tablet) + marca */}
      <div className="flex items-center gap-2 px-6 py-3 lg:px-0 lg:py-4">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir menú"
          aria-expanded={open}
          aria-controls="main-menu"
          className="-ml-2 lg:hidden h-10 w-10 flex items-center justify-center rounded hover:bg-slate-700"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <span className="font-semibold">MiPlata</span>
      </div>

      {/* Fondo oscuro detrás de la barra lateral (solo móvil/tablet) */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      {/* Barra lateral en móvil/tablet; fila horizontal desde lg */}
      <div
        id="main-menu"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85%] flex-col overflow-y-auto bg-slate-800 shadow-xl
          transition-[transform,visibility] duration-200
          ${open ? 'visible translate-x-0' : 'invisible -translate-x-full'}
          lg:visible lg:static lg:ml-6 lg:w-auto lg:max-w-none lg:flex-1 lg:translate-x-0 lg:flex-row
          lg:items-center lg:justify-between lg:overflow-visible lg:bg-transparent lg:shadow-none lg:transition-none`}
      >
        {/* Encabezado de la barra lateral (solo móvil/tablet) */}
        <div className="flex items-center justify-between px-6 py-5 lg:hidden">
          <span className="text-lg font-semibold">MiPlata</span>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeMenu}
            aria-label="Cerrar menú"
            className="-mr-2 h-10 w-10 flex items-center justify-center rounded hover:bg-slate-700"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col gap-1 px-3 lg:flex-row lg:p-0">
          <NavLink to="/" end className={linkClass} onClick={closeMenu}>Inicio</NavLink>
          <NavLink to="/transactions" className={linkClass} onClick={closeMenu}>Movimientos</NavLink>
          <NavLink to="/budgets" className={linkClass} onClick={closeMenu}>Presupuestos</NavLink>
          <NavLink to="/savings" className={linkClass} onClick={closeMenu}>Ahorro</NavLink>
          <NavLink to="/reports" className={linkClass} onClick={closeMenu}>Reportes</NavLink>
        </div>

        {/* Usuario: abajo de la barra lateral en móvil, a la derecha en escritorio */}
        <div className="mt-auto flex flex-col gap-3 border-t border-slate-700 px-6 py-4
          lg:mt-0 lg:flex-row lg:items-center lg:gap-4 lg:border-0 lg:p-0">
          {user?.name && <span className="text-base lg:text-sm text-right lg:text-left">Hola, {user.name}</span>}
          <button
            onClick={handleLogout}
            className="text-base lg:text-sm bg-slate-600 hover:bg-slate-500 px-3 py-2.5 lg:py-1 rounded"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </nav>
  );
}