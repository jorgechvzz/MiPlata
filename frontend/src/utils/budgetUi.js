const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

export const formatMoney = (value) => currency.format(Number(value));

// Colores y textos por estado de presupuesto (los define el backend: ok / warning / exceeded)
export const STATUS_STYLES = {
  ok: { bar: 'bg-emerald-500', text: 'text-emerald-700', label: 'Dentro del presupuesto' },
  warning: { bar: 'bg-amber-500', text: 'text-amber-700', label: 'Cerca del límite' },
  exceeded: { bar: 'bg-red-500', text: 'text-red-700', label: 'Presupuesto excedido' },
};