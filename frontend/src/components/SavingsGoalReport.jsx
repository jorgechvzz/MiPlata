import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { formatMoney } from '../utils/format.js';
import { compactNumber } from '../utils/chart.js';
import useMediaQuery from '../hooks/useMediaQuery.js';

// Mismos tres estados que la pantalla /savings (+ "sin meta")
const STATUS = {
  achieved: { color: '#10b981', legend: 'Cumplida' },
  in_progress: { color: '#f59e0b', legend: 'Ahorro parcial' },
  not_started: { color: '#f43f5e', legend: 'Sin ahorro' },
  no_goal: { color: '#cbd5e1', legend: 'Sin meta' },
};

// Umbrales del color de la consistencia
const GOOD_CONSISTENCY = 80;
const OK_CONSISTENCY = 50;

function consistencyColor(pct) {
  if (pct >= GOOD_CONSISTENCY) return 'text-emerald-600';
  if (pct >= OK_CONSISTENCY) return 'text-amber-600';
  return 'text-red-600';
}

// Un mes ya terminado se juzga; el mes en curso todavía "va en progreso"
function statusLabel(m) {
  if (m.status === 'achieved') return 'Cumplida';
  if (m.status === 'in_progress') return m.closed ? 'No alcanzada' : 'En progreso';
  if (m.status === 'not_started') return m.closed ? 'Sin ahorro' : 'Aún sin ahorro';
  return 'Sin meta';
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export default function SavingsGoalReport({ data }) {
  const { months, summary } = data;
  const hasNoGoals = months.every((m) => m.target === null);
  const isMobile = useMediaQuery('(max-width: 639px)');

  return (
    <>
      <section className="rounded-lg bg-white p-4 shadow-sm">
        {summary.evaluatedMonths > 0 ? (
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-sm text-slate-500">Consistencia</p>
              <p className={`text-3xl font-semibold ${consistencyColor(summary.consistency)}`}>
                {summary.consistency}%
              </p>
            </div>
            <p className="max-w-md text-sm text-slate-600">
              Cumpliste tu meta en <strong>{summary.achievedMonths}</strong> de{' '}
              <strong>{plural(summary.evaluatedMonths, 'mes evaluado', 'meses evaluados')}</strong>.
              Ahorraste en promedio {formatMoney(summary.avgSaved)} frente a una meta promedio de{' '}
              {formatMoney(summary.avgTarget)}.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Aún no hay meses terminados con meta para evaluar tu consistencia.
            {hasNoGoals && (
              <>
                {' '}
                Define tus metas en{' '}
                <Link to="/savings" className="font-medium text-slate-800 underline">
                  Ahorro
                </Link>
                .
              </>
            )}
          </p>
        )}

        <p className="mt-3 text-xs text-slate-500">
          El mes en curso no cuenta hasta que termine
          {summary.monthsWithoutGoal > 0 &&
            ` y ${plural(summary.monthsWithoutGoal, 'mes sin meta no se evalúa', 'meses sin meta no se evalúan')}`}
          .
        </p>
      </section>

      <section className="rounded-lg bg-white p-2 shadow-sm sm:p-4">
        <div className="h-72 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={months}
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
              <ReferenceLine y={0} stroke="#94a3b8" />
              <Tooltip
                formatter={(value, name) => [formatMoney(value), name]}
                contentStyle={isMobile ? { fontSize: 12 } : undefined}
              />
              <Bar dataKey="saved" name="Ahorro real" radius={[4, 4, 0, 0]}>
                {months.map((m) => (
                  <Cell key={`${m.year}-${m.month}`} fill={STATUS[m.status].color} />
                ))}
              </Bar>
              <Line
                type="linear"
                dataKey="target"
                name="Meta"
                stroke="#1e293b"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 3 }}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <li className="flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-dashed border-slate-800" />
            Meta
          </li>
          {Object.entries(STATUS).map(([key, { color, legend }]) => (
            <li key={key} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
              {legend}
            </li>
          ))}
        </ul>
      </section>

      <section className="overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Mes</th>
              <th className="px-4 py-3 text-right font-medium">Meta</th>
              <th className="px-4 py-3 text-right font-medium">Ahorro real</th>
              <th className="px-4 py-3 text-right font-medium">Diferencia</th>
              <th className="px-4 py-3 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map((m) => (
              <tr key={`${m.year}-${m.month}`} className="border-t border-slate-100">
                <td className="px-4 py-3 capitalize text-slate-700">{m.label}</td>
                <td className="px-4 py-3 text-right">
                  {m.target === null ? '—' : formatMoney(m.target)}
                </td>
                <td
                  className={`px-4 py-3 text-right ${m.saved < 0 ? 'text-red-600' : 'text-slate-700'}`}
                >
                  {formatMoney(m.saved)}
                </td>
                <td
                  className={`px-4 py-3 text-right font-medium ${
                    m.difference === null
                      ? 'text-slate-400'
                      : m.difference < 0
                        ? 'text-red-600'
                        : 'text-emerald-600'
                  }`}
                >
                  {m.difference === null
                    ? '—'
                    : `${m.difference > 0 ? '+' : ''}${formatMoney(m.difference)}`}
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: STATUS[m.status].color }}
                    />
                    {statusLabel(m)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}