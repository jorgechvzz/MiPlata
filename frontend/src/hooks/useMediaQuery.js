import { useCallback, useSyncExternalStore } from 'react';

// Devuelve true mientras la media query coincida, por ejemplo '(max-width: 639px)'.
// Recharts configura tamaños de letra y márgenes por props (no por CSS), así que los
// gráficos usan este hook para adaptarse al celular.
export default function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false, // valor en el servidor / primer render
  );
}