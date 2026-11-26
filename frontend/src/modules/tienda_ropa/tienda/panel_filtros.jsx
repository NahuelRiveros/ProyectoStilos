import { ChevronDown } from "lucide-react";
import SearchField from "../../../core/controls/ui/search_field.jsx";
import { cn } from "../../../core/utils/cn.js";
import MuestraColor from "./muestra_color.jsx";

const PASTILLA = "min-h-11 rounded-full border px-4 text-sm font-semibold";
const ELEGIDA = "border-(--kt-petrol) bg-(--kt-petrol) text-(--kt-accent-on-dark)";
const LIBRE = "border-(--kt-border) hover:border-(--kt-petrol)";

/**
 * ROP-90: sección plegable. Las que tienen algo elegido arrancan abiertas, así nunca queda un filtro
 * puesto escondido. `open` solo fija cómo arranca: después la abre y cierra la persona.
 */
function Seccion({ titulo, elegidos = 0, abierta = false, children }) {
  return (
    <details open={abierta || elegidos > 0} className="group border-t border-(--kt-border) pt-1 first:border-t-0">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-(--kt-ink-soft) [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          {titulo}
          {elegidos > 0 && <span className="rounded-full bg-(--kt-petrol) px-1.5 text-[11px] text-(--kt-accent-on-dark)">{elegidos}</span>}
        </span>
        <ChevronDown size={16} aria-hidden="true" className="transition group-open:rotate-180" />
      </summary>
      <div className="pb-3 pt-1">{children}</div>
    </details>
  );
}

/** Las opciones de filtro de la categoría (ROP-28): búsqueda, ofertas, color, talle, características y marca. */
export default function PanelFiltros({ filtros, opciones, numero, alternar, caracteristicas, alternarCaracteristica, poner }) {
  return (
    <div className="space-y-4">
      <SearchField value={filtros.q ?? ""} onSearch={(q) => poner("q", q)} label="Buscar prendas" placeholder="Buscar…" />
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={filtros.ofertas === "1"} onChange={(e) => poner("ofertas", e.target.checked ? "1" : "")} className="h-5 w-5 accent-(--kt-accent-comercial)" />
        Solo ofertas
      </label>
      <div>
        {(opciones?.colores.length ?? 0) > 0 && (
          <Seccion titulo="Color" elegidos={filtros.color ? 1 : 0} abierta>
            <div className="flex flex-wrap gap-2">
              {opciones.colores.map((c) => (
                <button key={c.id} type="button" title={c.nombre} aria-label={c.nombre} aria-pressed={numero("color") === c.id} onClick={() => alternar("color", c.id)}
                  className={cn("h-11 w-11 rounded-full border-2 p-1 transition", numero("color") === c.id ? "border-(--kt-petrol)" : "border-transparent hover:border-(--kt-border)")}>
                  <MuestraColor color={c} className="h-full w-full" />
                </button>
              ))}
            </div>
          </Seccion>
        )}
        {(opciones?.grupos_talle.length ?? 0) > 0 && (
          <Seccion titulo="Talle" elegidos={filtros.talle ? 1 : 0} abierta>
            <div className="space-y-3">
              {opciones.grupos_talle.map((g) => (
                <div key={g.id}>
                  {/* Con un solo grupo no hace falta el título (ej. en Calzado). */}
                  {opciones.grupos_talle.length > 1 && <p className="mb-1.5 text-xs text-(--kt-ink-soft)">{g.nombre}</p>}
                  <div className="flex flex-wrap gap-2">
                    {g.talles.map((t) => (
                      <button key={t.id} type="button" aria-pressed={numero("talle") === t.id} aria-label={`Talle ${t.nombre} (${g.nombre})`} onClick={() => alternar("talle", t.id)}
                        className={cn("min-h-11 min-w-11 rounded-xl border px-3 text-sm font-semibold", numero("talle") === t.id ? ELEGIDA : LIBRE)}>
                        {t.nombre}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Seccion>
        )}
        {(opciones?.caracteristicas ?? []).map((g) => (
          <Seccion key={g.id} titulo={g.nombre} elegidos={g.caracteristicas.filter((c) => caracteristicas.has(c.id)).length}>
            <div className="flex flex-wrap gap-2">
              {g.caracteristicas.map((c) => (
                <button key={c.id} type="button" aria-pressed={caracteristicas.has(c.id)} onClick={() => alternarCaracteristica(c.id)}
                  className={cn(PASTILLA, caracteristicas.has(c.id) ? ELEGIDA : LIBRE)}>
                  {c.nombre}
                </button>
              ))}
            </div>
          </Seccion>
        ))}
        {(opciones?.marcas.length ?? 0) > 0 && (
          <Seccion titulo="Marca" elegidos={filtros.marca ? 1 : 0} abierta>
            <select aria-label="Marca" value={filtros.marca ?? ""} onChange={(e) => poner("marca", e.target.value)} className="min-h-11 w-full rounded-xl border border-(--kt-border) bg-white px-3 text-sm">
              <option value="">Todas</option>
              {opciones.marcas.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          </Seccion>
        )}
      </div>
    </div>
  );
}
