import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import MonthPicker from '../components/MonthPicker.jsx';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const money = (value) => currency.format(Number(value));

const STATUS_STYLES = {
  ok: { bar: 'bg-emerald-500', text: 'text-emerald-700', label: 'Dentro del presupuesto' },
  warning: { bar: 'bg-amber-500', text: 'text-amber-700', label: 'Cerca del límite' },
  exceeded: { bar: 'bg-red-500', text: 'text-red-700', label: 'Presupuesto excedido' },
};

function getCurrentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; // "YYYY-MM"
}

export default function Budgets() {
  const { token } = useAuth();
  const [monthValue, setMonthValue] = useState(getCurrentMonthValue);
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState(null); // { totalLimit, totalSpent, budgets }
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState('');

  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [budgetToDelete, setBudgetToDelete] = useState(null); // presupuesto pendiente de confirmar
  const [deleting, setDeleting] = useState(false);

  // Categorías de gasto para el selector (una sola vez)
  useEffect(() => {
    let cancelled = false;
    apiFetch('/categories', { token })
      .then((res) => {
        const list = Array.isArray(res) ? res : res.categories ?? [];
        if (!cancelled) setCategories(list.filter((c) => c.type === 'EXPENSE'));
      })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [token]);

  // Presupuestos del mes seleccionado
  useEffect(() => {
    let cancelled = false;
    const [year, month] = monthValue.split('-');

    apiFetch(`/budgets?month=${Number(month)}&year=${year}`, { token })
      .then((res) => { if (!cancelled) setData(res); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [monthValue, token, reloadKey]);

  function handleMonthChange(value) {
    if (value === monthValue) return; // mismo mes: no hay nada que recargar
    setLoading(true);
    setError('');
    setMonthValue(value);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');

    const parsed = Number(amount);
    if (!categoryId) return setFormError('Elige una categoría.');
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return setFormError('Ingresa un monto mayor a 0.');
    }

    const [year, month] = monthValue.split('-');
    setSaving(true);
    try {
      await apiFetch('/budgets', {
        token,
        method: 'PUT',
        body: { categoryId, amountLimit: parsed, month: Number(month), year: Number(year) },
      });
      setAmount('');
      setCategoryId('');
      setLoading(true);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    setError('');
    try {
      await apiFetch(`/budgets/${budgetToDelete.id}`, { token, method: 'DELETE' });
      setLoading(true);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
      setBudgetToDelete(null);
    }
  }

  // Al elegir una categoría que ya tiene presupuesto, se precarga su monto para editarlo
  function handleCategoryChange(e) {
    const id = e.target.value;
    setCategoryId(id);
    const existing = data?.budgets.find((b) => b.categoryId === id);
    setAmount(existing ? existing.amountLimit : '');
  }

  const budgets = data?.budgets ?? [];
  const hasExisting = budgets.some((b) => b.categoryId === categoryId);

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <main className="max-w-3xl mx-auto p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold text-slate-800">Presupuestos</h1>
          <MonthPicker value={monthValue} onChange={handleMonthChange} />
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded">{error}</p>}

        <form onSubmit={handleSave} className="bg-white rounded-lg shadow-sm p-4 space-y-3">
          <h2 className="font-medium text-slate-800">Definir límite de gasto</h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={categoryId}
              onChange={handleCategoryChange}
              aria-label="Categoría"
              className="flex-1 border border-slate-300 rounded px-3 py-2 text-sm bg-white"
            >
              <option value="">Elige una categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="Monto máximo (S/)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label="Monto máximo"
              className="sm:w-48 border border-slate-300 rounded px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-sm px-4 py-2 rounded"
            >
              {saving ? 'Guardando…' : hasExisting ? 'Actualizar límite' : 'Guardar límite'}
            </button>
          </div>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
        </form>

        {loading ? (
          <p className="text-sm text-slate-500">Cargando presupuestos…</p>
        ) : budgets.length === 0 ? (
          <p className="text-sm text-slate-600 bg-white rounded-lg p-6 text-center">
            Aún no tienes presupuestos este mes. Elige una categoría y define cuánto quieres gastar como máximo.
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-600">
              Gastado {money(data.totalSpent)} de {money(data.totalLimit)} presupuestados
            </p>
            <ul className="space-y-3">
              {budgets.map((b) => {
                const style = STATUS_STYLES[b.status];
                return (
                  <li key={b.id} className="bg-white rounded-lg shadow-sm p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-800">{b.categoryName}</p>
                        <p className="text-sm text-slate-600">
                          {money(b.spent)} de {money(b.amountLimit)}
                        </p>
                      </div>
                      <button
                        onClick={() => setBudgetToDelete(b)}
                        className="text-sm text-slate-500 hover:text-red-600"
                      >
                        Eliminar
                      </button>
                    </div>
                    <div
                      className="mt-3 h-2 rounded-full bg-slate-200 overflow-hidden"
                      role="progressbar"
                      aria-valuenow={Math.min(b.percentage, 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Uso del presupuesto de ${b.categoryName}`}
                    >
                      <div
                        className={`h-full ${style.bar}`}
                        style={{ width: `${Math.min(b.percentage, 100)}%` }}
                      />
                    </div>
                    <p className={`mt-2 text-sm ${style.text}`}>
                      {b.percentage}% · {style.label}
                      {b.status === 'exceeded' && ` (${money(Math.abs(b.remaining))} de más)`}
                      {b.status !== 'exceeded' && ` (quedan ${money(b.remaining)})`}
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>

      <ConfirmModal
        open={budgetToDelete !== null}
        title="Eliminar presupuesto"
        message={budgetToDelete && `Se eliminará el límite de "${budgetToDelete.categoryName}" para este mes. Tus movimientos no se modifican.`}
        confirmLabel="Eliminar"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setBudgetToDelete(null)}
      />
    </div>
  );
}