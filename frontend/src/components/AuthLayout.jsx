// Estructura común de las pantallas de acceso (login, registro, recuperar contraseña…).
// Escritorio: panel de bienvenida a la izquierda y el formulario a la derecha.
// Móvil: banda compacta con la marca arriba y el formulario debajo.

const FEATURES = [
  {
    title: 'Registra tus movimientos',
    text: 'Anota tus ingresos y gastos en segundos.',
  },
  {
    title: 'Controla tus presupuestos',
    text: 'Mira cuánto llevas gastado antes de pasarte del límite.',
  },
  {
    title: 'Alcanza tus metas de ahorro',
    text: 'Compara lo que ahorras mes a mes con tu meta.',
  },
];

function Logo() {
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-base font-bold text-slate-900"
    >
      S/
    </span>
  );
}

function CheckIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mt-0.5 shrink-0 text-emerald-400"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.7 2.7L16 9.5" />
    </svg>
  );
}

export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 lg:flex-row">
      <aside className="bg-slate-800 px-6 py-5 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-1/2 lg:items-center lg:px-16 lg:py-12">
        <div className="lg:mx-auto lg:w-full lg:max-w-md">
          <div className="flex items-center justify-center gap-3 lg:justify-start">
            <Logo />
            <span className="text-xl font-semibold lg:text-2xl">MiPlata</span>
          </div>

          {/* Móvil: solo una frase corta */}
          <p className="mt-1 text-center text-sm text-slate-300 lg:hidden">
            Tu gestor de finanzas personales
          </p>

          {/* Escritorio: bienvenida completa */}
          <div className="hidden lg:block">
            <h2 className="mt-12 text-4xl font-semibold leading-tight">
              Te damos la bienvenida
            </h2>
            <p className="mt-4 text-lg text-slate-300">
              MiPlata es tu gestor de finanzas personales: todo tu dinero, claro y en un solo
              lugar.
            </p>

            <ul className="mt-10 space-y-5">
              {FEATURES.map((f) => (
                <li key={f.title} className="flex gap-3">
                  <CheckIcon />
                  <div>
                    <p className="font-medium">{f.title}</p>
                    <p className="text-sm text-slate-300">{f.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}