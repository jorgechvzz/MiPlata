import { formatMoney } from '../utils/format.js';

export default function SummaryCards({ summary, loading }) {
  const balanceColor = Number(summary?.balance) < 0 ? 'text-red-600' : 'text-slate-800';

  const cards = [
    { label: 'Ingresos', value: summary?.totalIncome, color: 'text-green-700' },
    { label: 'Gastos', value: summary?.totalExpense, color: 'text-red-600' },
    { label: 'Balance', value: summary?.balance, color: balanceColor },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div key={card.label} className="bg-white rounded-lg shadow p-5">
          <p className="text-sm text-slate-500">{card.label}</p>
          <p className={`text-2xl font-bold mt-1 ${card.color}`}>
            {loading || !summary ? '—' : formatMoney(card.value)}
          </p>
        </div>
      ))}
    </div>
  );
}