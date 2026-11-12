import { useState } from 'react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import FormInput from './FormInput.jsx';
import { toInputDate } from '../utils/dates.js';
import { amountError, normalizeAmount } from '../utils/validators.js';

const inputClass = 'w-full border border-slate-300 rounded px-3 py-2';

export default function TransactionFormModal({ categories, transaction, onClose, onSaved }) {
  const { token } = useAuth();
  const isEdit = Boolean(transaction);

  const [form, setForm] = useState({
    type: transaction?.type ?? 'EXPENSE',
    categoryId: transaction?.categoryId ?? '',
    amount: transaction ? String(Number(transaction.amount)) : '',
    date: transaction ? transaction.date.slice(0, 10) : toInputDate(new Date()),
    description: transaction?.description ?? '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const categoryOptions = categories.filter((c) => c.type === form.type);
  const amountMsg = amountError(form.amount);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleTypeChange(type) {
    // al cambiar de tipo, la categoría elegida deja de ser válida
    setForm({ ...form, type, categoryId: '' });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (amountMsg) return;
    setSaving(true);

    const body = {
      categoryId: form.categoryId,
      amount: Number(normalizeAmount(form.amount)),
      date: form.date,
      description: form.description.trim(),
    };

    try {
      if (isEdit) {
        await apiFetch(`/transactions/${transaction.id}`, { method: 'PUT', body, token });
      } else {
        const path = form.type === 'INCOME' ? '/transactions/income' : '/transactions/expense';
        await apiFetch(path, { method: 'POST', body, token });
      }
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    // El fondo hace scroll si el formulario no cabe (por ejemplo, con el teclado del
    // celular abierto); el contenedor interno lo centra cuando sí cabe.
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/40">
      <div className="flex min-h-full items-center justify-center p-4">
        <form onSubmit={handleSubmit}
          className="bg-white rounded-lg shadow-lg w-full max-w-md p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-800">
            {isEdit ? 'Editar movimiento' : 'Nuevo movimiento'}
          </h2>

          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

          <div className="grid grid-cols-2 gap-2">
            {[
              { value: 'EXPENSE', label: 'Gasto', active: 'bg-red-600 text-white' },
              { value: 'INCOME', label: 'Ingreso', active: 'bg-green-700 text-white' },
            ].map((opt) => (
              <button key={opt.value} type="button" disabled={isEdit}
                onClick={() => handleTypeChange(opt.value)}
                className={`py-2.5 sm:py-2 rounded border border-slate-300 disabled:opacity-60 ${
                  form.type === opt.value ? opt.active : 'bg-white text-slate-700'
                }`}>
                {opt.label}
              </button>
            ))}
          </div>

          <select name="categoryId" required value={form.categoryId}
            onChange={handleChange} className={inputClass}>
            <option value="" disabled>Selecciona una categoría</option>
            {categoryOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          {/* Móvil: monto y fecha apilados a todo el ancho; desde sm: lado a lado */}
          <div className="grid grid-cols-1 gap-3 items-start sm:grid-cols-2">
            <FormInput name="amount" type="text" inputMode="decimal" autoComplete="off" required
              placeholder="Monto (S/)" value={form.amount} onChange={handleChange}
              hint="Solo números. Ej: 150 o 150.50" error={amountMsg} />
            <input name="date" type="date" required max={toInputDate(new Date())}
              value={form.date} onChange={handleChange} className={inputClass} />
          </div>

          <input name="description" type="text" placeholder="Descripción (opcional)"
            value={form.description} onChange={handleChange} className={inputClass} />

          {/* Móvil: los dos botones se reparten el ancho; desde sm: alineados a la derecha */}
          <div className="grid grid-cols-2 gap-2 pt-2 sm:flex sm:justify-end">
            <button type="button" onClick={onClose}
              className="px-4 py-2.5 sm:py-2 rounded border border-slate-300 hover:bg-slate-100">
              Cancelar
            </button>
            <button type="submit" disabled={saving || Boolean(amountMsg)}
              className="px-4 py-2.5 sm:py-2 rounded bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50">
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}