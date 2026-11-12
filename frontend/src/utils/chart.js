// Utilidades compartidas por los gráficos de Reportes.

// Números cortos para el eje Y en pantallas angostas: 1200 → 1.2k
export function compactNumber(value) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${+(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${+(value / 1_000).toFixed(1)}k`;
  return String(value);
}