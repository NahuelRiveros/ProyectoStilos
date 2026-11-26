import { X } from "lucide-react";

export default function FiltrosActivos({ elegidos, quitar, limpiar }) {
  if (!elegidos.length) return null;
  return (
    <div role="group" aria-label="Filtros elegidos" className="mb-5 flex flex-wrap items-center gap-2">
      {elegidos.map((f) => (
        <button key={`${f.campo}-${f.valor ?? ""}`} type="button" onClick={() => quitar(f)} aria-label={`Quitar ${f.texto}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-(--kt-petrol) bg-(--kt-bg-soft) pl-4 pr-3 text-sm font-semibold hover:bg-white">
          {f.texto} <X size={15} aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={limpiar} className="min-h-11 px-2 text-sm font-semibold text-(--kt-accent-comercial) underline-offset-4 hover:underline">
        Limpiar todo
      </button>
    </div>
  );
}
