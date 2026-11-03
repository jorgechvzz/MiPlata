const AMOUNT_REGEX = /^\d+([.,]\d{1,2})?$/;
const NAME_REGEX = /^\p{L}[\p{L}\s'-]*$/u; // letras (con tildes), espacios, apóstrofe y guion
const MAX_AMOUNT = 99999999.99; // límite de tu columna Decimal(10, 2)

// Acepta "150,50" y "150.50" por igual
export function normalizeAmount(value) {
  return value.trim().replace(',', '.');
}

export function amountError(value) {
  if (!value) return '';
  if (!AMOUNT_REGEX.test(value.trim())) {
    return 'Registra solo números, con hasta 2 decimales (ej. 150 o 150.50).';
  }
  const n = Number(normalizeAmount(value));
  if (n <= 0) return 'El monto debe ser mayor a 0.';
  if (n > MAX_AMOUNT) return 'El monto es demasiado grande.';
  return '';
}

export function nameError(value) {
  if (!value) return '';
  return NAME_REGEX.test(value.trim()) ? '' : 'Usa solo letras (sin números ni símbolos).';
}

export function passwordError(value) {
  if (!value) return '';
  return value.length >= 8 ? '' : 'La contraseña debe tener al menos 8 caracteres.';
}

export function confirmPasswordError(password, confirm) {
  if (!confirm) return '';
  return password === confirm ? '' : 'Las contraseñas no coinciden.';
}