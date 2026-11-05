import { Link } from 'react-router-dom';
import BudgetProgressBar from './BudgetProgressBar.jsx';
import { formatMoney } from '../utils/budgetUi.js';

function currentMonthName() {
  const name = new Date().toLocaleDateString('es-PE', { month: 'long' });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// Alertas de presupuesto del mes actual (independientes del filtro de fechas del dashboard).
export default function BudgetAlerts({ data, loading, error }) {
  if (loading) {
    return <p className="text-sm text-slate-500">Revisando presupuestos…</p>;
  }
  if (error) {
    return (
      <p className="text-sm text-slate-500 bg-white rounded-lg shadow-sm p-4">
        No se pudieron cargar las alertas de presupuesto.
      </p>
    );
  }

  const budgets = data?.budgets ?? [];

  if (budgets.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-4 text-sm text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span>Define presupuestos por categoría para recibir alertas cuando te acerques al límite.</span>
        <Link to="/budgets" className="text-slate-800 font-medium hover:underline">
          Definir presupuestos
        </Link>
      </div>
    );
  }

  // El backend ya los ordena por % de uso; aquí solo nos quedamos con los que requieren atención.
  const alerts = budgets.filter((b) => b.status !== 'ok');

  if (alerts.length === 0) {
    return (
      <div className="bg-emerald-50 text-emerald-800 rounded-lg p-4 text-sm flex flex-wrap items-center justify-between gap-2">
        <span>Vas bien: todos tus presupuestos de {currentMonthName()} están dentro del límite.</span>
        <Link to="/budgets" className="font-medium hover:underline">Ver presupuestos</Link>
      </div>
    );
  }

  const hasExceeded = alerts.some((b) => b.status === 'exceeded');

  return (
    <section
      role="alert"
      className={`rounded-lg p-4 border ${
        hasExceeded ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={`font-medium ${hasExceeded ? 'text-red-800' : 'text-amber-800'}`}>
          {hasExceeded
            ? `Superaste el presupuesto en ${alerts.filter((b) => b.status === 'exceeded').length === 1 ? 'una categoría' : 'varias categorías'}`
            : 'Te estás acercando al límite de tu presupuesto'}
          <span className="font-normal"> · {currentMonthName()}</span>
        </h2>
        <Link to="/budgets" className="text-sm text-slate-700 font-medium hover:underline">
          Ver presupuestos
        </Link>
      </div>

      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {alerts.map((b) => (
          <li key={b.id} className="bg-white rounded-lg p-3 shadow-sm">
            <p className="font-medium text-slate-800">{b.categoryName}</p>
            <p className="text-sm text-slate-600">
              {formatMoney(b.spent)} de {formatMoney(b.amountLimit)}
            </p>
            <BudgetProgressBar budget={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}