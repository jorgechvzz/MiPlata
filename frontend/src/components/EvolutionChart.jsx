import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatMoney, formatPeriod } from '../utils/format.js';

export default function EvolutionChart({ data, loading }) {
  const chartData = (data ?? []).map((row) => ({
    period: formatPeriod(row.period),
    Ingresos: Number(row.income),
    Gastos: Number(row.expense),
  }));

  return (
    <div className="bg-white rounded-lg shadow p-5">
      <h2 className="text-base font-semibold text-slate-800 mb-4">Evolución de ingresos y gastos</h2>

      {loading && !data ? (
        <p className="text-sm text-slate-500">Cargando...</p>
      ) : chartData.length === 0 ? (
        <p className="text-sm text-slate-500">No hay movimientos en este rango de fechas.</p>
      ) : (
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="period" />
            <YAxis tickFormatter={(v) => `S/ ${v}`} width={80} />
            <Tooltip formatter={(value) => formatMoney(value)} />
            <Legend />
            <Bar dataKey="Ingresos" fill="#15803d" />
            <Bar dataKey="Gastos" fill="#dc2626" />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}