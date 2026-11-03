export default function FormInput({ hint, error, ...inputProps }) {
  return (
    <div>
      <input
        {...inputProps}
        className={`w-full border rounded px-3 py-2 ${
          error ? 'border-red-500 bg-red-50' : 'border-slate-300'
        }`}
      />
      {error ? (
        <p className="mt-1 text-xs text-red-600">⚠ {error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}