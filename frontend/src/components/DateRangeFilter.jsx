import { getCurrentMonthRange, getLastMonthRange, getLastMonthsRange } from '../utils/dates.js';

const PRESETS = [
  { label: 'Este mes', getRange: getCurrentMonthRange },
  { label: 'Mes pasado', getRange: getLastMonthRange },
  { label: 'Últimos 6 meses', getRange: () => getLastMonthsRange(6) },
];

const BUTTON_BASE =
  'flex-1 sm:flex-none whitespace-nowrap text-xs sm:text-sm rounded px-2 sm:px-3 py-2.5 sm:py-2 border transition-colors';
const BUTTON_ACTIVE = 'bg-slate-800 text-white border-slate-800 hover:bg-slate-700';
const BUTTON_INACTIVE = 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100';

function isSameRange(a, b) {
  return a.startDate === b.startDate && a.endDate === b.endDate;
}

export default function DateRangeFilter({ range, onChange }) {
  // Marca como activo el preset cuyo rango coincide con el seleccionado.
  // Si el usuario editó las fechas a mano, ningún preset coincide y ninguno se marca.
  const activeLabel = PRESETS.find((preset) => isSameRange(range, preset.getRange()))?.label;

  function handleField(e) {
    if (!e.target.value) return; // ignora si el usuario borra el campo
    onChange({ ...range, [e.target.name]: e.target.value });
  }

  return (
    // Móvil: fechas en dos columnas y los atajos en una fila propia debajo.
    // Desde sm: todo en una misma línea, como antes.
    <div className="bg-white rounded-lg shadow p-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end sm:gap-4">
      <label className="min-w-0 text-sm text-slate-600">
        Desde
        <input type="date" name="startDate" value={range.startDate} max={range.endDate}
          onChange={handleField}
          className="block w-full min-w-0 mt-1 border border-slate-300 rounded px-3 py-2" />
      </label>

      <label className="min-w-0 text-sm text-slate-600">
        Hasta
        <input type="date" name="endDate" value={range.endDate} min={range.startDate}
          onChange={handleField}
          className="block w-full min-w-0 mt-1 border border-slate-300 rounded px-3 py-2" />
      </label>

      {/* Los tres atajos se reparten el ancho y no se parten en dos líneas.
          flex-wrap queda solo como salvavidas para pantallas muy angostas. */}
      <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-1">
        {PRESETS.map((preset) => {
          const isActive = preset.label === activeLabel;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.getRange())}
              aria-pressed={isActive}
              className={`${BUTTON_BASE} ${isActive ? BUTTON_ACTIVE : BUTTON_INACTIVE}`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}