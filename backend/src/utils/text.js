// Pone en mayúscula solo la primera letra del texto (y quita espacios sobrantes)
export function capitalizeFirst(text) {
  if (typeof text !== 'string') return text;
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toLocaleUpperCase('es') + trimmed.slice(1);
}

// Pone en mayúscula la primera letra de cada palabra (para nombres y lugares)
export function capitalizeWords(text) {
  if (typeof text !== 'string') return text;
  return text.trim().split(/\s+/).map(capitalizeFirst).join(' ');
}