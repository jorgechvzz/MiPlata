import { useState } from 'react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  buildTransactionsCsv,
  downloadFile,
  exportReportPdf,
} from '../utils/exporters.js';

const pad = (n) => String(n).padStart(2, '0');

// Un poco más altos en móvil (py-2) para que sean cómodos de tocar
const buttonClass =
  'rounded-md border border-slate-300 bg-white px-3 py-2 sm:py-1.5 text-sm text-slate-700 ' +
  'transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Exporta el periodo que se está viendo en Reportes.
 * `history` es la lista mensual ya cargada (sirve para saber desde/hasta
 * y para el resumen del PDF); los movimientos se piden al backend.
 */
export default function ExportButtons({ history, disabled = false }) {
  const { token, user } = useAuth();
  const [busy, setBusy] = useState(''); // '' | 'csv' | 'pdf'
  const [error, setError] = useState('');

  async function handleExport(kind) {
    setBusy(kind);
    setError('');

    try {
      const first = history[0];
      const last = history[history.length - 1];
      const from = `${first.year}-${pad(first.month)}`;
      const to = `${last.year}-${pad(last.month)}`;

      const transactions = await apiFetch(`/reports/transactions?from=${from}&to=${to}`, {
        token,
      });

      if (kind === 'csv') {
        downloadFile(
          buildTransactionsCsv(transactions),
          `movimientos_${from}_a_${to}.csv`,
          'text/csv;charset=utf-8',
        );
      } else {
        await exportReportPdf({
          history,
          transactions,
          userName: [user?.name, user?.lastName].filter(Boolean).join(' '),
          filename: `reporte_${from}_a_${to}.pdf`,
        });
      }
    } catch (err) {
      setError(err.message || 'No se pudo exportar el archivo');
    } finally {
      setBusy('');
    }
  }

  const isDisabled = disabled || busy !== '' || history.length === 0;

  return (
    // Móvil: los dos botones se reparten el ancho; desde sm: alineados a la derecha como antes
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
      {error && (
        <p role="alert" className="col-span-2 text-sm text-red-600 sm:mr-auto">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => handleExport('csv')}
        disabled={isDisabled}
        className={buttonClass}
      >
        {busy === 'csv' ? 'Generando…' : 'Exportar CSV'}
      </button>
      <button
        type="button"
        onClick={() => handleExport('pdf')}
        disabled={isDisabled}
        className={buttonClass}
      >
        {busy === 'pdf' ? 'Generando…' : 'Exportar PDF'}
      </button>
    </div>
  );
}