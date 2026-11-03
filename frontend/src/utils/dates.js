// Formatea a YYYY-MM-DD usando la fecha LOCAL (toISOString() usaría UTC y puede correr el día)
export function toInputDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthRange() {
  const now = new Date();
  return {
    startDate: toInputDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    endDate: toInputDate(now),
  };
}

export function getLastMonthRange() {
  const now = new Date();
  return {
    startDate: toInputDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
    endDate: toInputDate(new Date(now.getFullYear(), now.getMonth(), 0)), // día 0 = último día del mes anterior
  };
}

export function getLastMonthsRange(months) {
  const now = new Date();
  return {
    startDate: toInputDate(new Date(now.getFullYear(), now.getMonth() - (months - 1), 1)),
    endDate: toInputDate(now),
  };
}

export function getDaysBetween(startDate, endDate) {
  const ms = new Date(endDate) - new Date(startDate);
  return Math.round(ms / 86400000) + 1;
}