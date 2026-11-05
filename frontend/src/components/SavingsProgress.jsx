import { Link } from 'react-router-dom';
import { formatMoney } from '../utils/budgetUi.js';

const STATUS = {
  achieved: { bar: 'bg-emerald-500', text: 'text-emerald-700' },
  in_progress: { bar: 'bg-slate-700', text: 'text-slate-700' },
  not_started: { bar: 'bg-slate-300', text: 'text-red-700' },
};

function statusMessage(d) {
  if (d.status === 'achieved') {
    return Number(d.surplus) > 0
      ? `¡Meta alcanzada! La superaste por ${formatMoney(d.surplus)}.`
      : '¡Meta alcanzada!';
  }
  if (d.status === 'in_progress') {
    return `${d.percentage}% · te faltan ${formatMoney(d.remaining)}`;
  }
  return 'Todavía no has ahorrado este mes: tus gastos igualan o superan tus ingresos.';
}

// Indicador de ahorro del mes vs. la meta. Lo usan el dashboard y la pantalla de ahorro.
export default function SavingsProgress({ data, loading, error, showLink = false }) {
  return (
    <section className="bg-white rounded-lg shadow-sm p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium text-slate-800">Meta de ahorro</h2>
        {showLink && data && (
          <Link to="/savings" className="text-sm text-slate-700 font-medium hover:underline">
            {data.goal ? 'Editar meta' : 'Definir meta'}
          </Link>
        )}
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Calculando tu ahorro…</p>
      ) : error || !data ? (
        <p className="mt-4 text-sm text-slate-500">No se pudo cargar la meta de ahorro.</p>
      ) : !data.goal ? (
        <div className="mt-4 text-sm text-slate-600 space-y-1">
          <p>Aún no definiste una meta de ahorro para este mes.</p>
          <p>
            Hasta ahora has ahorrado{' '}
            <span className="font-medium text-slate-800">{formatMoney(data.saved)}</span>{' '}
            (ingresos menos gastos).
          </p>
        </div>
      ) : (
        <>
          <p className="mt-3 text-sm text-slate-600">
            Ahorrado <span className="font-medium text-slate-800">{formatMoney(data.saved)}</span>{' '}
            de {formatMoney(data.goal.targetAmount)}
          </p>
          <div
            className="mt-3 h-2 rounded-full bg-slate-200 overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.min(data.percentage, 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso de la meta de ahorro"
          >
            <div
              className={`h-full ${STATUS[data.status].bar}`}
              style={{ width: `${Math.min(data.percentage, 100)}%` }}
            />
          </div>
          <p className={`mt-2 text-sm ${STATUS[data.status].text}`}>{statusMessage(data)}</p>
          <p className="mt-3 text-xs text-slate-500">
            Ahorro = ingresos ({formatMoney(data.income)}) − gastos ({formatMoney(data.expense)}) del mes.
          </p>
        </>
      )}
    </section>
  );
}