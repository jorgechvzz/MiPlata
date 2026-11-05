import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client.js';

// Pide `${resource}?month=&year=` para el mes actual (por ejemplo '/budgets').
// Devuelve { data, loading, error }; un fallo aquí no debe romper el resto de la pantalla.
export default function useCurrentMonthData(resource, token) {
  const [state, setState] = useState({ data: null, loading: true, error: false });

  useEffect(() => {
    let cancelled = false;
    const now = new Date();

    apiFetch(`${resource}?month=${now.getMonth() + 1}&year=${now.getFullYear()}`, { token })
      .then((data) => { if (!cancelled) setState({ data, loading: false, error: false }); })
      .catch(() => { if (!cancelled) setState({ data: null, loading: false, error: true }); });

    return () => { cancelled = true; };
  }, [resource, token]);

  return state;
}