import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import Navbar from '../components/Navbar.jsx';
import ExportButtons from '../components/ExportButtons.jsx';
import SavingsGoalReport from '../components/SavingsGoalReport.jsx';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatMoney } from '../utils/format.js';
import useMediaQuery from '../hooks/useMediaQuery.js';
import { compactNumber } from '../utils/chart.js';

const PERIOD_OPTIONS = [2, 3, 6, 12]; // bimestre, trimestre, semestre, año móvil
const MAX_RANGE_MONTHS = 60; // igual que el backend
const YEARS_BACK = 5;

const TABS = [
  { id: 'balance', label: 'Balance', endpoint: 'monthly-history' },
  { id: 'goal', label: 'Meta de ahorro', endpoint: 'savings-vs-goal' },
];

const pad = (n) => String(n).padStart(2, '0');

function getCurrent() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    value: `${now.getFullYear()}-${pad(now.getMonth() + 1)}`, // "YYYY-MM"
  };
}

function monthLabel(month, year) {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('es-PE', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

const withLabel = (m) => ({ ...m, label: monthLabel(m.month, m.year) });

function monthsBetween(from, to) {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm) + 1;
}

function validateRange(from, to) {
  if (!from || !to) return 'Elige el mes inicial y el mes final.';
  if (from > to) return 'El mes inicial no puede ser posterior al mes final.';
  if (monthsBetween(from, to) > MAX_RANGE_MONTHS) {
    return `El rango máximo es de ${MAX_RANGE_MONTHS} meses (5 años).`;
  }
  return '';
}

// Un poco más altos en móvil (py-2) para que sean cómodos de tocar
const buttonClass = (active) =>
  `rounded-md border px-3 py-2 sm:py-1.5 text-sm transition-colors ${
    active
      ? 'border-slate-800 bg-slate-800 text-white'
      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
  }`;

export default function Reports() {
  const { token } = useAuth();
  const current = getCurrent();
  const isMobile = useMediaQuery('(max-width: 639px)');

  const [tab, setTab] = useState('balance'); // 'balance' | 'goal'
  const [mode, setMode] = useState('months'); // 'months' | 'year' | 'custom'
  const [months, setMonths] = useState(12);
  const [year, setYear] = useState(current.year);
  const [from, setFrom] = useState(() => {
    const d = new Date(current.year, current.month - 6, 1); // hace 5 meses → 6 en total
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  });
  const [to, setTo] = useState(current.value);

  // Guardamos el resultado junto con la petición que lo produjo (endpoint + filtro).
  // Así "cargando" se deduce (petición actual ≠ petición del resultado)
  // y no hace falta setLoading dentro de los handlers.
  const [result, setResult] = useState({ key: null, data: null, error: '' });

  const customError = mode === 'custom' ? validateRange(from, to) : '';

  let query = null;
  if (mode === 'months') {
    query = `months=${months}`;
  } else if (mode === 'year') {
    // En el año en curso solo llegamos hasta el mes actual
    const lastMonth = year === current.year ? current.month : 12;
    query = `from=${year}-01&to=${year}-${pad(lastMonth)}`;
  } else if (!customError) {
    query = `from=${from}&to=${to}`;
  }

  const endpoint = TABS.find((t) => t.id === tab).endpoint;
  const requestKey = query ? `${endpoint}?${query}` : null;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;

    apiFetch(`/reports/${requestKey}`, { token })
      .then((data) => {
        if (cancelled) return;
        const normalized =
          endpoint === 'monthly-history'
            ? data.map(withLabel)
            : { ...data, months: data.months.map(withLabel) };
        setResult({ key: requestKey, data: normalized, error: '' });
      })
      .catch((err) => {
        if (cancelled) return;
        setResult({
          key: requestKey,
          data: null,
          error: err.message || 'No se pudo cargar el reporte',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, endpoint, token]);

  const isCurrent = requestKey !== null && result.key === requestKey;
  const loading = requestKey !== null && !isCurrent;
  const error = isCurrent ? result.error : '';
  const data = isCurrent && !error ? result.data : null;

  // La clave de la petición incluye el endpoint, así que `data` siempre
  // corresponde a la pestaña activa.
  const history = tab === 'balance' && data ? data : [];
  const goalData = tab === 'goal' && data ? data : null;
  const periodRows = tab === 'balance' ? history : (goalData?.months ?? []);
  const isEmpty = history.every((m) => m.income === 0 && m.expenses === 0);

  const rangeText =
    periodRows.length > 0
      ? `${periodRows[0].label} – ${periodRows[periodRows.length - 1].label}`
      : 'Cómo ha evolucionado tu dinero mes a mes.';

  const yearOptions = Array.from({ length: YEARS_BACK }, (_, i) => current.year - i);

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-6 p-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Reportes</h1>
          <p className="text-sm capitalize text-slate-500">{rangeText}</p>
        </div>

        <div role="tablist" className="flex gap-2 border-b border-slate-300">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm transition-colors ${
                tab === t.id
                  ? 'border-slate-800 font-medium text-slate-800'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <section className="space-y-4 rounded-lg bg-white p-4 shadow-sm">
          {/* Móvil: rejilla 2×2 de botones del mismo tamaño; desde sm: fila a la izquierda, como antes */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {PERIOD_OPTIONS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode('months');
                  setMonths(value);
                }}
                aria-pressed={mode === 'months' && months === value}
                className={`${buttonClass(mode === 'months' && months === value)} w-full sm:w-auto`}
              >
                Últimos {value} meses
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Año
              <select
                value={mode === 'year' ? String(year) : ''}
                onChange={(e) => {
                  setMode('year');
                  setYear(Number(e.target.value));
                }}
                className={`rounded-md border px-3 py-2 sm:py-1.5 text-sm ${
                  mode === 'year'
                    ? 'border-slate-800 bg-slate-800 text-white'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                <option value="" disabled>
                  Elegir…
                </option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setMode('custom')}
              aria-pressed={mode === 'custom'}
              className={buttonClass(mode === 'custom')}
            >
              Personalizado
            </button>
          </div>

          {mode === 'custom' && (
            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:flex sm:flex-wrap sm:items-end">
              <label className="flex min-w-0 flex-col gap-1 text-sm text-slate-600">
                Desde
                <input
                  type="month"
                  value={from}
                  max={current.value}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full min-w-0 rounded-md border border-slate-300 px-3 py-2 sm:py-1.5 text-sm text-slate-800"
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-sm text-slate-600">
                Hasta
                <input
                  type="month"
                  value={to}
                  max={current.value}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full min-w-0 rounded-md border border-slate-300 px-3 py-2 sm:py-1.5 text-sm text-slate-800"
                />
              </label>
              {customError && (
                <p role="alert" className="col-span-2 text-center text-sm text-red-600 sm:text-left">
                  {customError}
                </p>
              )}
            </div>
          )}
        </section>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading && <p className="text-slate-500">Cargando reporte…</p>}

        {goalData && <SavingsGoalReport data={goalData} />}

        {tab === 'balance' && data && isEmpty && (
          <p className="rounded-lg bg-white p-6 text-center text-slate-500 shadow-sm">
            Aún no hay movimientos en este periodo. Registra ingresos o gastos para ver tu
            historial.
          </p>
        )}

        {tab === 'balance' && data && !isEmpty && (
          <>
            <ExportButtons history={history} />

            <section className="rounded-lg bg-white p-2 shadow-sm sm:p-4">
              <div className="h-72 sm:h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={history}
                    margin={isMobile ? { top: 8, right: 8, left: 0, bottom: 0 } : undefined}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={isMobile ? { fontSize: 11 } : undefined}
                      interval={isMobile ? 'preserveStartEnd' : 'preserveEnd'}
                      minTickGap={isMobile ? 4 : 5}
                    />
                    <YAxis
                      width={isMobile ? 40 : undefined}
                      tick={isMobile ? { fontSize: 11 } : undefined}
                      tickFormatter={isMobile ? compactNumber : undefined}
                    />
                    <Tooltip
                      formatter={(value) => formatMoney(value)}
                      contentStyle={isMobile ? { fontSize: 12 } : undefined}
                    />
                    <Legend
                      iconSize={isMobile ? 10 : 14}
                      wrapperStyle={isMobile ? { fontSize: 12 } : undefined}
                    />
                    <Bar dataKey="income" name="Ingresos" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Gastos" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    <Line
                      type="monotone"
                      dataKey="balance"
                      name="Balance"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="overflow-x-auto rounded-lg bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">Mes</th>
                    <th className="px-4 py-3 text-right font-medium">Ingresos</th>
                    <th className="px-4 py-3 text-right font-medium">Gastos</th>
                    <th className="px-4 py-3 text-right font-medium">Balance</th>
                    <th className="px-4 py-3 text-right font-medium">Acumulado</th>
                  </tr>
                </thead>
                <tbody>
                  {[...history].reverse().map((m) => (
                    <tr key={`${m.year}-${m.month}`} className="border-t border-slate-100">
                      <td className="px-4 py-3 capitalize text-slate-700">{m.label}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(m.income)}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(m.expenses)}</td>
                      <td
                        className={`px-4 py-3 text-right font-medium ${
                          m.balance < 0 ? 'text-red-600' : 'text-emerald-600'
                        }`}
                      >
                        {formatMoney(m.balance)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right ${
                          m.accumulated < 0 ? 'text-red-600' : 'text-slate-700'
                        }`}
                      >
                        {formatMoney(m.accumulated)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>
    </div>
  );
}