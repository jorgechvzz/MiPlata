import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import DateRangeFilter from '../components/DateRangeFilter.jsx';
import SummaryCards from '../components/SummaryCards.jsx';
import ExpensesPieChart from '../components/ExpensesPieChart.jsx';
import EvolutionChart from '../components/EvolutionChart.jsx';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getCurrentMonthRange, getDaysBetween } from '../utils/dates.js';

export default function Dashboard() {
  const { token } = useAuth();
  const [range, setRange] = useState(getCurrentMonthRange);
  const [data, setData] = useState(null); // { summary, categories, evolution }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const query = `startDate=${range.startDate}&endDate=${range.endDate}`;
    const groupBy = getDaysBetween(range.startDate, range.endDate) <= 62 ? 'week' : 'month';

    Promise.all([
      apiFetch(`/dashboard/summary?${query}`, { token }),
      apiFetch(`/dashboard/expenses-by-category?${query}`, { token }),
      apiFetch(`/dashboard/evolution?${query}&groupBy=${groupBy}`, { token }),
    ])
      .then(([summary, categories, evolution]) => {
        if (!cancelled) setData({ summary, categories, evolution: evolution.data });
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [range, token]);

  function handleRangeChange(newRange) {
    setLoading(true);
    setError('');
    setRange(newRange);
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <h1 className="text-xl font-semibold text-slate-800">Resumen financiero</h1>

        <DateRangeFilter range={range} onChange={handleRangeChange} />

        {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded">{error}</p>}

        <SummaryCards summary={data?.summary} loading={loading} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ExpensesPieChart data={data?.categories} loading={loading} />
          <EvolutionChart data={data?.evolution} loading={loading} />
        </div>
      </main>
    </div>
  );
}