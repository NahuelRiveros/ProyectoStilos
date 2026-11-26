import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronRight, Sparkles, SlidersHorizontal, X } from "lucide-react";
import Pagination from "../../../core/controls/ui/pagination.jsx";
import { useCatalogo, useCategoriasTienda, useFiltrosTienda, useMarcasTienda } from "../hooks/use_ropa.js";
import { cn } from "../../../core/utils/cn.js";
import { imagenCloudinary } from "../../../core/utils/imagen_cloudinary.js";
import PrendaCard from "./prenda_card.jsx";
import CintaMarcas from "./cinta_marcas.jsx";
import { ErrorReintentar, GrillaCargando, Vacio } from "./estados.jsx";
import PanelFiltros from "./panel_filtros.jsx";
import FiltrosActivos from "./filtros_activos.jsx";
import { filtrosElegidos } from "./filtros_elegidos.js";

const CAMPOS = ["q", "categoria", "marca", "color", "talle", "car", "ofertas", "orden", "pagina"];
const ORDENES = [["novedades", "Novedades"], ["menor_precio", "Menor precio"], ["mayor_precio", "Mayor precio"]];
const prendasTexto = (n) => `${n} ${n === 1 ? "prenda" : "prendas"}`;

/** Camino de la raíz a la categoría `id` dentro del árbol, o []. */
function caminoA(arbol, id) {
  for (const nodo of arbol) {
    if (nodo.id === id) return [nodo];
    const debajo = caminoA(nodo.hijas, id);
    if (debajo.length) return [nodo, ...debajo];
  }
  return [];
}

/** Catálogo (ROP-11, ROP-28, ROP-39, ROP-88 a ROP-91): búsqueda, categorías con migas, filtros, ofertas y orden. Todo en la URL. */
export default function CatalogoPage() {
  const [params, setParams] = useSearchParams();
  const filtros = useMemo(() => Object.fromEntries(CAMPOS.map((c) => [c, params.get(c) ?? ""]).filter(([, v]) => v)), [params]);
  const numero = (campo) => (filtros[campo] ? Number(filtros[campo]) : null);

  const prendas = useCatalogo({ ...filtros, pagina: filtros.pagina ?? 1 });
  const categorias = useCategoriasTienda();
  // ROP-28: las opciones son las de la categoría elegida (en Calzado, solo números de calzado).
  const opciones = useFiltrosTienda(filtros.categoria);
  const marcas = useMarcasTienda();

  const arbol = categorias.data ?? [];
  const camino = caminoA(arbol, numero("categoria"));
  const actual = camino.at(-1);
  // ROP-88: solo las subcategorías con prendas, con cuántas tiene cada una.
  const hijas = (actual ? actual.hijas : arbol).filter((c) => c.cantidad > 0);

  // poner: fija un valor (vacío lo saca). Cualquier cambio que no sea de página vuelve a la página 1.
  const poner = useCallback((campo, valor) => {
    setParams((anterior) => {
      const nuevo = new URLSearchParams(anterior);
      if (valor === "" || valor == null) nuevo.delete(campo); else nuevo.set(campo, valor);
      if (campo !== "pagina") nuevo.delete("pagina");
      return nuevo;
    });
  }, [setParams]);
  // alternar: tocar el color o talle ya elegido lo saca.
  const alternar = (campo, valor) => poner(campo, numero(campo) === valor ? "" : valor);
  // ROP-39: se pueden elegir varias características; van juntas en la URL ("car=1,7").
  const caracteristicas = new Set((filtros.car ?? "").split(",").filter(Boolean).map(Number));
  const alternarCaracteristica = (id) => {
    const nuevas = new Set(caracteristicas);
    if (nuevas.has(id)) nuevas.delete(id); else nuevas.add(id);
    poner("car", [...nuevas].join(","));
  };
  // La categoría y el orden no son filtros: se mantienen al limpiar.
  const limpiar = () => setParams({ ...(actual && { categoria: String(actual.id) }), ...(filtros.orden && { orden: filtros.orden }) });

  const elegidos = filtrosElegidos(filtros, opciones.data, caracteristicas);
  const quitar = (f) => (f.campo === "car" ? alternarCaracteristica(f.valor) : poner(f.campo, ""));
  const hayFiltros = elegidos.length > 0;
  // ROP-91: la portada y las marcas, solo en "Todo" sin filtros; adentro de una categoría van directo las prendas.
  const conPortada = !actual && !hayFiltros;
  const total = prendas.data?.paginacion.total;

  // ROP-90: en celular los filtros abren en una hoja desde abajo (se cierra con Escape o tocando afuera).
  const [verFiltros, setVerFiltros] = useState(false);
  const cerrarRef = useRef(null);
  useEffect(() => {
    if (!verFiltros) return undefined;
    const conEscape = (e) => { if (e.key === "Escape") setVerFiltros(false); };
    document.addEventListener("keydown", conEscape);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cerrarRef.current?.focus();
    return () => { document.removeEventListener("keydown", conEscape); document.body.style.overflow = antes; };
  }, [verFiltros]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9">
      <nav aria-label="Ubicación" className="flex flex-wrap items-center gap-1 text-sm text-(--kt-ink-soft)">
        <button type="button" onClick={() => poner("categoria", "")} className="min-h-11 hover:text-(--kt-ink)">Todo</button>
        {camino.map((c) => (
          <span key={c.id} className="flex items-center gap-1">
            <ChevronRight size={14} aria-hidden="true" />
            <button type="button" onClick={() => poner("categoria", c.id)} aria-current={c.id === actual.id ? "page" : undefined} className={cn("min-h-11", c.id === actual.id && "font-semibold text-(--kt-ink)")}>{c.nombre}</button>
          </span>
        ))}
      </nav>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.24em] text-(--kt-accent-comercial)"><Sparkles size={14} aria-hidden="true" /> Selección multimarca</p>
          <h1 className="kt-display text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">{actual?.nombre ?? "Colección"}</h1>
        </div>
        <span className="hidden pb-1 text-sm font-medium text-(--kt-ink-soft) sm:block">Encontrá eso que va con vos.</span>
      </div>

      {conPortada && (
        <>
          <section aria-labelledby="catalogo-campana" className="relative isolate mb-7 min-h-64 overflow-hidden rounded-[1.6rem] bg-(--kt-night) text-white">
            {prendas.data?.items?.find((p) => p.foto)?.foto && <img src={imagenCloudinary(prendas.data.items.find((p) => p.foto).foto, 1100)} alt="" aria-hidden="true" className="absolute inset-y-0 right-0 h-full w-full object-cover object-center opacity-35 sm:w-3/5 sm:opacity-55" />}
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-(--kt-night) via-(--kt-night)/90 to-(--kt-night)/20" />
            <div className="relative flex min-h-64 max-w-2xl flex-col items-start justify-center p-6 sm:min-h-72 sm:p-10">
              <p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-(--kt-accent-on-dark)">Nueva temporada | Stilo's</p>
              <h2 id="catalogo-campana" className="kt-display mt-3 max-w-lg text-3xl font-black uppercase leading-[.98] tracking-tight sm:text-5xl">Tu próximo look está acá</h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-white/75 sm:text-base">Explorá prendas, descubrí tus marcas favoritas y encontrá algo para cada día.</p>
              <Link to="/catalogo?ofertas=1" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-(--kt-accent-on-dark) px-5 text-sm font-extrabold uppercase tracking-wide text-(--kt-night) transition hover:-translate-y-0.5 hover:bg-white">Ver promociones <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          </section>
          {(marcas.data?.length ?? 0) > 0 && <section aria-label="Explorar por marca" className="mb-8 rounded-2xl border border-(--kt-border) bg-(--kt-bg-soft) p-4 sm:p-5"><div className="mb-3 flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-(--kt-accent-comercial)">Tus favoritas</p><h2 className="kt-display mt-1 text-lg font-extrabold uppercase tracking-tight sm:text-xl">Marcas que marcan estilo</h2></div><span className="hidden text-xs text-(--kt-ink-soft) sm:block">Elegí una para ver su colección</span></div><CintaMarcas marcas={marcas.data} /></section>}
        </>
      )}

      {hijas.length > 0 && (
        <nav aria-label="Subcategorías" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {hijas.map((c) => (
            <button key={c.id} type="button" onClick={() => poner("categoria", c.id)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-(--kt-border) bg-white pl-4 pr-3 text-sm font-semibold hover:border-(--kt-petrol)">
              {c.nombre} <span className="rounded-full bg-(--kt-bg-soft) px-2 text-xs text-(--kt-ink-soft)">{c.cantidad}</span>
            </button>
          ))}
        </nav>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[15rem_1fr]">
        <div onClick={(e) => { if (e.target === e.currentTarget) setVerFiltros(false); }}
          className={cn(verFiltros ? "fixed inset-0 z-50 flex items-end bg-(--kt-night)/50 lg:static lg:z-auto lg:bg-transparent" : "hidden", "lg:block")}>
          <aside aria-label="Filtros" role={verFiltros ? "dialog" : undefined} aria-modal={verFiltros || undefined}
            className="flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-white lg:h-fit lg:max-h-none lg:rounded-2xl lg:border lg:border-(--kt-border)">
            <div className="flex items-center justify-between gap-2 border-b border-(--kt-border) px-4 py-2 lg:border-0 lg:pt-4">
              <p className="flex min-h-11 items-center gap-2 font-semibold"><SlidersHorizontal size={17} aria-hidden="true" /> Filtros</p>
              <button ref={cerrarRef} type="button" onClick={() => setVerFiltros(false)} aria-label="Cerrar filtros" className="grid h-11 w-11 place-items-center rounded-full hover:bg-(--kt-bg-soft) lg:hidden">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto px-4 py-3">
              <PanelFiltros filtros={filtros} opciones={opciones.data} numero={numero} alternar={alternar}
                caracteristicas={caracteristicas} alternarCaracteristica={alternarCaracteristica} poner={poner} />
            </div>
            <div className="flex gap-3 border-t border-(--kt-border) p-4 lg:hidden">
              {hayFiltros && <button type="button" onClick={limpiar} className="min-h-12 rounded-xl border border-(--kt-border) px-4 text-sm font-semibold">Limpiar</button>}
              <button type="button" onClick={() => setVerFiltros(false)} className="min-h-12 flex-1 rounded-xl bg-(--kt-accent-comercial) px-4 text-sm font-bold text-white">
                {total === undefined ? "Ver prendas" : `Ver ${prendasTexto(total)}`}
              </button>
            </div>
          </aside>
        </div>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <button type="button" aria-haspopup="dialog" aria-expanded={verFiltros} onClick={() => setVerFiltros(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-(--kt-border) bg-white px-4 text-sm font-semibold lg:hidden">
              <SlidersHorizontal size={17} aria-hidden="true" /> Filtrar
              {hayFiltros && <span className="rounded-full bg-(--kt-petrol) px-1.5 text-xs text-(--kt-accent-on-dark)">{elegidos.length}</span>}
            </button>
            <p aria-live="polite" className="hidden text-sm text-(--kt-ink-soft) lg:block">{total !== undefined && prendasTexto(total)}</p>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-(--kt-ink-soft)">Ordenar</span>
              <select value={filtros.orden ?? "novedades"} onChange={(e) => poner("orden", e.target.value === "novedades" ? "" : e.target.value)} className="min-h-11 rounded-xl border border-(--kt-border) bg-white px-3 font-semibold">
                {ORDENES.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
              </select>
            </label>
          </div>
          <FiltrosActivos elegidos={elegidos} quitar={quitar} limpiar={limpiar} />
          {prendas.isPending ? <GrillaCargando cantidad={12} />
            : prendas.isError ? <ErrorReintentar consulta={prendas} mensaje="No pudimos cargar las prendas." />
            : prendas.data.items.length === 0 ? (
              <Vacio titulo="No encontramos prendas">
                {hayFiltros ? "Probá sacando algún filtro." : <>Todavía no hay prendas en esta categoría. <Link to="/catalogo" className="font-semibold underline">Ver toda la colección</Link></>}
              </Vacio>
            )
            : (
              <>
                <div className={cn("grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3", prendas.isPlaceholderData && "opacity-60")}>
                  {prendas.data.items.map((p) => <PrendaCard key={p.id} prenda={p} />)}
                </div>
                <Pagination
                  page={prendas.data.paginacion.page}
                  pages={prendas.data.paginacion.totalPages}
                  total={prendas.data.paginacion.total}
                  disabled={prendas.isFetching}
                  onChange={(pagina) => { poner("pagina", pagina); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                />
              </>
            )}
        </div>
      </div>
    </div>
  );
}
