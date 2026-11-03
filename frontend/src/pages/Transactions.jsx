import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import TransactionFormModal from '../components/TransactionFormModal.jsx';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatMoney, formatDate } from '../utils/format.js';

export default function Transactions() {
  const { token } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [month, setMonth] = useState(''); // formato YYYY-MM, filtra en el cliente
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [formModal, setFormModal] = useState(null); // null = cerrado | { transaction: null | objeto }
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch('/categories', { token })
      .then((data) => { if (!cancelled) setCategories(data.categories ?? []); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    const query = typeFilter ? `?type=${typeFilter}` : '';
    apiFetch(`/transactions${query}`, { token })
      .then((data) => {
        if (!cancelled) setTransactions(Array.isArray(data) ? data : data.transactions ?? []);
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [typeFilter, token, refreshKey]);

  function reload() {
    setError('');
    setLoading(true);
    setRefreshKey((k) => k + 1);
  }

  function handleTypeFilter(e) {
    setLoading(true);
    setTypeFilter(e.target.value);
  }

  function handleSaved() {
    setFormModal(null);
    reload();
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      await apiFetch(`/transactions/${toDelete.id}`, { method: 'DELETE', token });
      setToDelete(null);
      reload();
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const categoryById = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const visible = month ? transactions.filter((t) => t.date.slice(0, 7) === month) : transactions;

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <main className="max-w-5xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-slate-800">Movimientos</h1>
          <button onClick={() => setFormModal({ transaction: null })}
            className="bg-slate-800 text-white px-4 py-2 rounded hover:bg-slate-700">
            + Nuevo movimiento
          </button>
        </div>

        <div className="bg-white rounded-lg shadow p-4 flex flex-wrap items-end gap-4">
          <label className="text-sm text-slate-600">
            Tipo
            <select value={typeFilter} onChange={handleTypeFilter}
              className="block mt-1 border border-slate-300 rounded px-3 py-2">
              <option value="">Todos</option>
              <option value="INCOME">Ingresos</option>
              <option value="EXPENSE">Gastos</option>
            </select>
          </label>
          <label className="text-sm text-slate-600">
            Mes
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
              className="block mt-1 border border-slate-300 rounded px-3 py-2" />
          </label>
          {month && (
            <button onClick={() => setMonth('')}
              className="text-sm border border-slate-300 rounded px-3 py-2 hover:bg-slate-100">
              Quitar mes
            </button>
          )}
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded">{error}</p>}

        <div className="bg-white rounded-lg shadow overflow-x-auto">
          {loading ? (
            <p className="p-5 text-sm text-slate-500">Cargando...</p>
          ) : visible.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              No hay movimientos para mostrar. Usa "Nuevo movimiento" para registrar el primero.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-left">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Descripción</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(t.date)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        t.type === 'INCOME' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
                      }`}>
                        {t.type === 'INCOME' ? 'Ingreso' : 'Gasto'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{categoryById[t.categoryId] ?? t.category?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{t.description || '—'}</td>
                    <td className={`px-4 py-3 text-right font-medium whitespace-nowrap ${
                      t.type === 'INCOME' ? 'text-green-700' : 'text-red-600'
                    }`}>
                      {t.type === 'INCOME' ? '+' : '−'} {formatMoney(t.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button onClick={() => setFormModal({ transaction: t })}
                        className="text-slate-700 underline mr-3">Editar</button>
                      <button onClick={() => setToDelete(t)}
                        className="text-red-600 underline">Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {formModal && (
        <TransactionFormModal
          categories={categories}
          transaction={formModal.transaction}
          onClose={() => setFormModal(null)}
          onSaved={handleSaved}
        />
      )}

      {toDelete && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">¿Eliminar movimiento?</h2>
            <p className="text-sm text-slate-600">
              Se eliminará {toDelete.type === 'INCOME' ? 'el ingreso' : 'el gasto'} de{' '}
              <strong>{formatMoney(toDelete.amount)}</strong> del {formatDate(toDelete.date)}.
              Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setToDelete(null)}
                className="px-4 py-2 rounded border border-slate-300 hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={confirmDelete} disabled={deleting}
                className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
                {deleting ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}