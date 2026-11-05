const TYPE_STYLES = {
  warning: { border: 'border-amber-400', title: 'text-amber-800', tag: 'Atención', tagClass: 'bg-amber-100 text-amber-800' },
  positive: { border: 'border-emerald-400', title: 'text-emerald-800', tag: 'Bien hecho', tagClass: 'bg-emerald-100 text-emerald-800' },
  info: { border: 'border-slate-300', title: 'text-slate-800', tag: 'Dato', tagClass: 'bg-slate-100 text-slate-600' },
};

// Sugerencias automáticas del mes actual (comparadas con el mes anterior).
export default function Suggestions({ data, loading, error }) {
  const suggestions = data?.suggestions ?? [];

  return (
    <section className="bg-white rounded-lg shadow-sm p-5">
      <h2 className="font-medium text-slate-800">Sugerencias para ti</h2>
      {data && (
        <p className="text-xs text-slate-500 mt-1">
          {data.isPartial
            ? `Comparando los primeros ${data.comparedUntilDay} días del mes con el mismo tramo de ${data.comparedWith}.`
            : `Comparado con ${data.comparedWith}.`}
        </p>
      )}

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Analizando tus hábitos…</p>
      ) : error ? (
        <p className="mt-4 text-sm text-slate-500">No se pudieron cargar las sugerencias.</p>
      ) : suggestions.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">
          Aún no hay suficiente información. Registra movimientos este mes y el anterior para recibir sugerencias.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {suggestions.map((s) => {
            const style = TYPE_STYLES[s.type];
            return (
              <li key={s.id} className={`border-l-4 ${style.border} pl-3 py-1`}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className={`text-sm font-medium ${style.title}`}>{s.title}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${style.tagClass}`}>{style.tag}</span>
                </div>
                <p className="text-sm text-slate-600 mt-0.5">{s.message}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
