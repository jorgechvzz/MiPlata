import { STATUS_STYLES, formatMoney } from '../utils/budgetUi.js';

// Barra de progreso + texto de estado de un presupuesto (verde / amarillo / rojo).
export default function BudgetProgressBar({ budget }) {
  const style = STATUS_STYLES[budget.status];
  const width = Math.min(budget.percentage, 100);

  return (
    <>
      <div
        className="mt-3 h-2 rounded-full bg-slate-200 overflow-hidden"
        role="progressbar"
        aria-valuenow={width}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Uso del presupuesto de ${budget.categoryName}`}
      >
        <div className={`h-full ${style.bar}`} style={{ width: `${width}%` }} />
      </div>
      <p className={`mt-2 text-sm ${style.text}`}>
        {budget.percentage}% · {style.label}
        {budget.status === 'exceeded'
          ? ` (${formatMoney(Math.abs(budget.remaining))} de más)`
          : ` (quedan ${formatMoney(budget.remaining)})`}
      </p>
    </>
  );
}