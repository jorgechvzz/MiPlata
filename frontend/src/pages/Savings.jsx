import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import MonthPicker from '../components/MonthPicker.jsx';
import SavingsProgress from '../components/SavingsProgress.jsx';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

function getCurrentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; // "YYYY-MM"
}

export default function Savings() {
  const { token } = useAuth();
  const [monthValue, setMonthValue] = useState(getCurrentMonthValue);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState('');

  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const [year, month] = monthValue.split('-');

    apiFetch(`/savings-goals?month=${Number(month)}&year=${year}`, { token })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setAmount(res.goal ? res.goal.targetAmount : ''); // precargar la meta para editarla
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [monthValue, token, reloadKey]);

  function handleMonthChange(value) {
    if (value === monthValue) return;
    setLoading(true);
    setError('');
    setFormError('');
    setMonthValue(value);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');

    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return setFormError('Ingresa una meta mayor a 0.');
    }

    const [year, month] = monthValue.split('-');
    setSaving(true);
    try {
      await apiFetch('/savings-goals', {
        token,
        method: 'PUT',
        body: { targetAmount: parsed, month: Number(month), year: Number(year) },
      });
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
      await apiFetch(`/savings-goals/${data.goal.id}`, { token, method: 'DELETE' });
      setLoading(true);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  const hasGoal = Boolean(data?.goal);

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <main className="max-w-3xl mx-auto p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold text-slate-800">Meta de ahorro</h1>
          <MonthPicker value={monthValue} onChange={handleMonthChange} />
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded">{error}</p>}

        <form onSubmit={handleSave} className="bg-white rounded-lg shadow-sm p-4 space-y-3">
          <h2 className="font-medium text-slate-800">
            {hasGoal ? 'Cambiar la meta de este mes' : 'Definir meta de este mes'}
          </h2>
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Texto de 16 px en móvil: evita el zoom automático de Safari en iPhone */}
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="¿Cuánto quieres ahorrar? (S/)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label="Meta de ahorro"
              className="flex-1 border border-slate-300 rounded px-3 py-2.5 sm:py-2 text-base sm:text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-base sm:text-sm px-4 py-2.5 sm:py-2 rounded"
            >
              {saving ? 'Guardando…' : hasGoal ? 'Actualizar meta' : 'Guardar meta'}
            </button>
            {hasGoal && (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="rounded px-3 py-2.5 sm:py-2 text-sm text-slate-500 hover:bg-red-50 hover:text-red-600"
              >
                Eliminar
              </button>
            )}
          </div>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
        </form>

        <SavingsProgress data={data} loading={loading} error={false} />
      </main>

      <ConfirmModal
        open={confirmingDelete}
        title="Eliminar meta de ahorro"
        message="Se eliminará la meta de este mes. Tus movimientos no se modifican."
        confirmLabel="Eliminar"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}