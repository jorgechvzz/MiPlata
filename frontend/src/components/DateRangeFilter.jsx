import { getCurrentMonthRange, getLastMonthRange, getLastMonthsRange } from '../utils/dates.js';

const PRESETS = [
  { label: 'Este mes', getRange: getCurrentMonthRange },
  { label: 'Mes pasado', getRange: getLastMonthRange },
  { label: 'Últimos 6 meses', getRange: () => getLastMonthsRange(6) },
];

export default function DateRangeFilter({ range, onChange }) {
  function handleField(e) {
    if (!e.target.value) return; // ignora si el usuario borra el campo
    onChange({ ...range, [e.target.name]: e.target.value });
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 flex flex-wrap items-end gap-4">
      <label className="text-sm text-slate-600">
        Desde
        <input type="date" name="startDate" value={range.startDate} max={range.endDate}
          onChange={handleField}
          className="block mt-1 border border-slate-300 rounded px-3 py-2" />
      </label>

      <label className="text-sm text-slate-600">
        Hasta
        <input type="date" name="endDate" value={range.endDate} min={range.startDate}
          onChange={handleField}
          className="block mt-1 border border-slate-300 rounded px-3 py-2" />
      </label>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button key={preset.label} type="button"
            onClick={() => onChange(preset.getRange())}
            className="text-sm border border-slate-300 rounded px-3 py-2 hover:bg-slate-100">
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}