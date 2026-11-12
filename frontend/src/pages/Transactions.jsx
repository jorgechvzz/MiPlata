import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import TransactionFormModal from '../components/TransactionFormModal.jsx';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatMoney, formatDate } from '../utils/format.js';

// Etiqueta Ingreso / Gasto, compartida por la tabla (escritorio) y las tarjetas (móvil)
function TypeBadge({ type }) {
  return (
    <span className={`px-2 py-1 rounded text-xs font-medium ${
      type === 'INCOME' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
    }`}>
      {type === 'INCOME' ? 'Ingreso' : 'Gasto'}
    </span>
  );
}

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

  // Estable entre renders: ConfirmModal lo usa como dependencia de su useEffect
  const cancelDelete = useCallback(() => setToDelete(null), []);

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
  const categoryName = (t) => categoryById[t.categoryId] ?? t.category?.name ?? '—';
  const visible = month ? transactions.filter((t) => t.date.slice(0, 7) === month) : transactions;

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-4 sm:space-y-6">
        {/* Título y botón: en móvil el botón ocupa todo el ancho debajo del título */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-xl font-semibold text-slate-800">Movimientos</h1>
          <button onClick={() => setFormModal({ transaction: null })}
            className="w-full sm:w-auto bg-slate-800 text-white px-4 py-2.5 sm:py-2 rounded hover:bg-slate-700">
            + Nuevo movimiento
          </button>
        </div>

        {/* Filtros: dos columnas en móvil, en fila desde sm */}
        <div className="bg-white rounded-lg shadow p-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end sm:gap-4">
          <label className="text-sm text-slate-600">
            Tipo
            <select value={typeFilter} onChange={handleTypeFilter}
              className="block w-full mt-1 border border-slate-300 rounded px-3 py-2">
              <option value="">Todos</option>
              <option value="INCOME">Ingresos</option>
              <option value="EXPENSE">Gastos</option>
            </select>
          </label>
          <label className="text-sm text-slate-600">
            Mes
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
              className="block w-full mt-1 border border-slate-300 rounded px-3 py-2" />
          </label>
          {month && (
            <button onClick={() => setMonth('')}
              className="col-span-2 text-sm border border-slate-300 rounded px-3 py-2 hover:bg-slate-100">
              Quitar mes
            </button>
          )}
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded">{error}</p>}

        <div className="bg-white rounded-lg shadow">
          {loading ? (
            <p className="p-5 text-sm text-slate-500">Cargando...</p>
          ) : visible.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              No hay movimientos para mostrar. Usa "Nuevo movimiento" para registrar el primero.
            </p>
          ) : (
            <>
              {/* Móvil: una tarjeta por movimiento */}
              <ul className="md:hidden divide-y divide-slate-100">
                {visible.map((t) => (
                  <li key={t.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 break-words">
                          {t.description || categoryName(t)}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatDate(t.date)}{t.description ? ` · ${categoryName(t)}` : ''}
                        </p>
                      </div>
                      <p className={`font-semibold whitespace-nowrap ${
                        t.type === 'INCOME' ? 'text-green-700' : 'text-red-600'
                      }`}>
                        {t.type === 'INCOME' ? '+' : '−'} {formatMoney(t.amount)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <TypeBadge type={t.type} />
                      <div className="flex gap-2">
                        <button onClick={() => setFormModal({ transaction: t })}
                          className="text-sm text-slate-700 border border-slate-300 rounded px-3 py-2 hover:bg-slate-100">
                          Editar
                        </button>
                        <button onClick={() => setToDelete(t)}
                          className="text-sm text-red-600 border border-red-200 rounded px-3 py-2 hover:bg-red-50">
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Escritorio y tablet: tabla completa */}
              <div className="hidden md:block overflow-x-auto">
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
                        <td className="px-4 py-3"><TypeBadge type={t.type} /></td>
                        <td className="px-4 py-3">{categoryName(t)}</td>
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
              </div>
            </>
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

      <ConfirmModal
        open={toDelete !== null}
        title="¿Eliminar movimiento?"
        message={toDelete && (
          <>
            Se eliminará {toDelete.type === 'INCOME' ? 'el ingreso' : 'el gasto'} de{' '}
            <strong>{formatMoney(toDelete.amount)}</strong> del {formatDate(toDelete.date)}.
            Esta acción no se puede deshacer.
          </>
        )}
        confirmLabel="Eliminar"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  );
}