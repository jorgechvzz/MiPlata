// Ajusta 'PEN' si manejas otra moneda (por ejemplo 'USD')
const currencyFormatter = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
});

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];


export function formatMoney(value) {
  return currencyFormatter.format(Number(value));
}

// "2026-09" -> "sep 2026"   |   "2026-09-14" (lunes de la semana) -> "Sem 14 sep"
export function formatPeriod(period) {
  const [year, month, day] = period.split('-');
  const monthName = MONTHS[Number(month) - 1];
  return day ? `Sem ${Number(day)} ${monthName}` : `${monthName} ${year}`;
}

// Las fechas se guardan como medianoche/mediodía UTC, así que se muestran en UTC
// para que el día no se corra por la zona horaria.
export function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('es-PE', {
    timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric',
  });
}