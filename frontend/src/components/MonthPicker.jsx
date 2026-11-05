import { useEffect, useRef, useState } from 'react';

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const MIN_YEAR = 2000; // mismo rango que valida el backend
const MAX_YEAR = 2100;

function toValue(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`; // "YYYY-MM"
}

// Selector de mes propio. Recibe y devuelve valores "YYYY-MM".
export default function MonthPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => Number(value.slice(0, 4)));
  const containerRef = useRef(null);

  const selectedYear = Number(value.slice(0, 4));
  const selectedMonth = Number(value.slice(5, 7)) - 1;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Cerrar con clic fuera o con Escape
  useEffect(() => {
    if (!open) return;

    function handleMouseDown(e) {
      if (!containerRef.current?.contains(e.target)) setOpen(false);
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function toggle() {
    if (!open) setViewYear(selectedYear); // al abrir, mostrar el año seleccionado
    setOpen((o) => !o);
  }

  function pick(monthIndex) {
    onChange(toValue(viewYear, monthIndex));
    setOpen(false);
  }

  function pickCurrentMonth() {
    onChange(toValue(currentYear, currentMonth));
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Elegir mes"
        className="flex items-center gap-2 border border-slate-300 rounded px-3 py-1.5 text-sm bg-white hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <span>{MONTHS[selectedMonth]} de {selectedYear}</span>
        <svg viewBox="0 0 20 20" className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="3" y="4" width="14" height="13" rx="2" />
          <path d="M3 8h14M7 2v4M13 2v4" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Selector de mes"
          className="absolute right-0 z-20 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-3 shadow-lg"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              disabled={viewYear <= MIN_YEAR}
              aria-label="Año anterior"
              className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              ‹
            </button>
            <span className="text-sm font-medium text-slate-800">{viewYear}</span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              disabled={viewYear >= MAX_YEAR}
              aria-label="Año siguiente"
              className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {MONTHS.map((name, i) => {
              const isSelected = viewYear === selectedYear && i === selectedMonth;
              const isCurrent = viewYear === currentYear && i === currentMonth;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => pick(i)}
                  aria-pressed={isSelected}
                  className={`rounded px-2 py-2 text-sm ${
                    isSelected
                      ? 'bg-slate-800 text-white'
                      : `text-slate-700 hover:bg-slate-100 ${isCurrent ? 'ring-1 ring-slate-400' : ''}`
                  }`}
                >
                  {name.slice(0, 3)}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={pickCurrentMonth}
            className="mt-3 w-full rounded py-1.5 text-sm text-slate-600 hover:bg-slate-100"
          >
            Este mes
          </button>
        </div>
      )}
    </div>
  );
}