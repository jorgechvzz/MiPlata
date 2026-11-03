import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { formatMoney } from '../utils/format.js';

const COLORS = ['#0f766e', '#2563eb', '#d97706', '#be185d', '#7c3aed', '#65a30d', '#dc2626', '#475569'];

export default function ExpensesPieChart({ data, loading }) {
  const categories = data?.categories ?? [];
  const chartData = categories.map((c) => ({ name: c.categoryName, value: Number(c.amount) }));

  return (
    <div className="bg-white rounded-lg shadow p-5">
      <h2 className="text-base font-semibold text-slate-800 mb-4">Gastos por categoría</h2>

      {loading && !data ? (
        <p className="text-sm text-slate-500">Cargando...</p>
      ) : chartData.length === 0 ? (
        <p className="text-sm text-slate-500">No hay gastos en este rango de fechas.</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name"
                innerRadius={60} outerRadius={100} paddingAngle={2}
                label={({ percent }) => `${(percent * 100).toFixed(1)}%`}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => formatMoney(value)} />
            </PieChart>
          </ResponsiveContainer>

          <ul className="mt-4 space-y-2">
            {categories.map((c, i) => (
              <li key={c.categoryId} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="inline-block w-3 h-3 rounded-full"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  {c.categoryName}
                </span>
                <span className="text-slate-600">
                  {formatMoney(c.amount)} · {c.percentage}%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}