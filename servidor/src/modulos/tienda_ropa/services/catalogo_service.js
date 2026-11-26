import { Op, col, fn } from "sequelize";
import { noExiste } from "../../../core/services/common/errores.js";
import { normalizarPaginacion, armarPaginacion } from "../../../core/services/common/pagination.js";
import { CategoriaRopa, MarcaRopa, ColorRopa, GrupoTalle, Talle, GrupoCaracteristica, Caracteristica, Prenda, PrendaCaracteristica, PrendaVariante, PrendaImagen } from "../models/index.js";
import { armarArbol, conDescendientes, contarPorRama } from "../reglas.js";
import { otrosColores, wherePrendas } from "./prendas_service.js";

// Tienda pública (ROP-10 a ROP-12): solo prendas activas de categorías visibles.

const POR_PAGINA = 24;
const aNumero = (v) => (v === null || v === undefined ? null : Number(v));

/** Una categoría se ve si está activa y todas las de arriba también. */
async function categoriasVisibles() {
  const todas = await CategoriaRopa.findAll({ order: [["orden", "ASC"], ["nombre", "ASC"]], raw: true });
  const porId = new Map(todas.map((c) => [c.id, c]));
  const visible = (c) => c.activo && (!c.padre_id || (porId.has(c.padre_id) && visible(porId.get(c.padre_id))));
  return todas.filter(visible);
}

export async function arbolCategorias() {
  const visibles = await categoriasVisibles();
  // ROP-88: las mismas prendas que lista el catálogo (activas), para que la tienda oculte las categorías vacías.
  const propias = await Prenda.findAll({
    where: { activo: true, categoria_id: visibles.map((c) => c.id) },
    attributes: ["categoria_id", [fn("COUNT", col("id")), "cantidad"]], group: ["categoria_id"], raw: true,
  });
  const arbol = contarPorRama(
    armarArbol(visibles.map(({ id, nombre, slug, padre_id }) => ({ id, nombre, slug, padre_id }))),
    new Map(propias.map((p) => [p.categoria_id, Number(p.cantidad)])),
  );
  // ROP-72: las principales llevan la foto de la prenda visible más nueva de su rama (para las tarjetas del inicio).
  const fotos = await Promise.all(arbol.map((raiz) => fotoDeRama(conDescendientes(visibles, raiz.id))));
  return arbol.map((raiz, i) => ({ ...raiz, foto: fotos[i] }));
}

async function fotoDeRama(categorias) {
  const prenda = await Prenda.findOne({
    where: { activo: true, categoria_id: categorias },
    attributes: ["id"],
    include: [{ model: PrendaImagen, as: "imagenes", attributes: ["url", "orden"], required: true }],
    order: [["creado_en", "DESC"], ["id", "DESC"], [{ model: PrendaImagen, as: "imagenes" }, "orden", "ASC"]],
    subQuery: false,
  });
  return prenda?.imagenes[0]?.url ?? null;
}

/** Las características de esas prendas, agrupadas y en el orden del panel (ROP-39 y ROP-58). */
async function caracteristicasDe(prendaIds) {
  if (!prendaIds.length) return [];
  const usadas = await PrendaCaracteristica.findAll({ where: { prenda_id: prendaIds }, attributes: ["caracteristica_id"], raw: true });
  if (!usadas.length) return [];
  return GrupoCaracteristica.findAll({
    attributes: ["id", "nombre"],
    include: [{ model: Caracteristica, as: "caracteristicas", attributes: ["id", "nombre"], where: { id: [...new Set(usadas.map((u) => u.caracteristica_id))] } }],
    order: [["orden", "ASC"], ["nombre", "ASC"], [{ model: Caracteristica, as: "caracteristicas" }, "orden", "ASC"]],
  });
}

/**
 * Marcas, colores, talles y características que de verdad se pueden comprar hoy: el filtro nunca da vacío por
 * un valor sin prendas. ROP-28: con `categoria`, solo lo de esa categoría (en Calzado, solo números de
 * calzado); los talles vienen agrupados por su grupo (Ropa, Jeans, Calzado, Niños).
 */
export async function opcionesDeFiltro({ categoria } = {}) {
  const visibles = await categoriasVisibles();
  const dentro = categoria ? new Set(conDescendientes(visibles, categoria)) : null;
  const categorias = visibles.map((c) => c.id).filter((id) => !dentro || dentro.has(id));
  const variantes = await PrendaVariante.findAll({
    where: { disponible: true },
    include: [{ model: Prenda, as: "prenda", attributes: ["id", "marca_id"], where: { activo: true, categoria_id: categorias } }],
    attributes: ["color_id", "talle_id"],
  });
  const ids = (campo) => [...new Set(variantes.map((v) => v[campo]))];
  const dePrenda = (campo) => [...new Set(variantes.map((v) => v.prenda[campo]).filter(Boolean))];
  const [marcas, colores, grupos, caracteristicas] = await Promise.all([
    MarcaRopa.findAll({ where: { id: dePrenda("marca_id"), activo: true }, attributes: ["id", "nombre"], order: [["nombre", "ASC"]] }),
    ColorRopa.findAll({ where: { id: ids("color_id") }, attributes: ["id", "nombre", "hex", "hex2", "patron"], order: [["orden", "ASC"], ["nombre", "ASC"]] }),
    GrupoTalle.findAll({
      attributes: ["id", "nombre"],
      include: [{ model: Talle, as: "talles", attributes: ["id", "nombre", "orden"], where: { id: ids("talle_id") } }],
      order: [["orden", "ASC"], ["nombre", "ASC"], [{ model: Talle, as: "talles" }, "orden", "ASC"]],
    }),
    caracteristicasDe(dePrenda("id")),
  ]);
  return { marcas, colores, grupos_talle: grupos, caracteristicas };
}

/** ROP-26: marcas para el inicio, solo las activas que tienen alguna prenda a la vista. */
export async function marcasTienda() {
  const visibles = (await categoriasVisibles()).map((c) => c.id);
  const usadas = await Prenda.findAll({ where: { activo: true, categoria_id: visibles }, attributes: ["marca_id"], group: ["marca_id"], raw: true });
  return MarcaRopa.findAll({
    where: { id: usadas.map((p) => p.marca_id).filter(Boolean), activo: true },
    attributes: ["id", "nombre", "logo_url"], order: [["nombre", "ASC"]],
  });
}

// El id al final desempata: sin él, dos prendas al mismo precio pueden repetirse entre páginas.
const ORDEN = {
  novedades: [["creado_en", "DESC"], ["id", "DESC"]],
  menor_precio: [["precio", "ASC"], ["id", "DESC"]],
  mayor_precio: [["precio", "DESC"], ["id", "DESC"]],
};

export async function listarCatalogo({ pagina, orden = "novedades", ofertas = false, ...filtros }) {
  const { page, limit, offset } = normalizarPaginacion({ page: pagina, limit: POR_PAGINA });
  const visibles = (await categoriasVisibles()).map((c) => c.id);
  const condiciones = [await wherePrendas(filtros), { activo: true, categoria_id: visibles }];
  // ROP-17: el esquema de la prenda asegura que precio_anterior, si está, es mayor que el precio.
  if (ofertas) condiciones.push({ precio_anterior: { [Op.ne]: null } });
  const { rows, count } = await Prenda.findAndCountAll({
    where: { [Op.and]: condiciones }, attributes: ATRIBUTOS_TARJETA, order: ORDEN[orden], limit, offset,
  });
  return { items: await tarjetas(rows), paginacion: armarPaginacion({ page, limit, total: count }) };
}

const ATRIBUTOS_TARJETA = ["id", "slug", "nombre", "precio", "precio_anterior", "marca_id"];
const MAX_RELACIONADAS = 4; // ROP-19

/** Lo que muestra la tarjeta de la grilla: foto, colores disponibles y si está agotada. */
async function tarjetas(rows) {
  const ids = rows.map((p) => p.id);
  if (!ids.length) return [];
  const [fotos, variantes] = await Promise.all([
    PrendaImagen.findAll({ where: { prenda_id: ids }, order: [["orden", "ASC"]], raw: true }),
    PrendaVariante.findAll({
      where: { prenda_id: ids, disponible: true },
      include: [{ model: ColorRopa, as: "color", attributes: ["id", "nombre", "hex", "hex2", "patron"] }],
      attributes: ["prenda_id", "color_id"],
    }),
  ]);
  return rows.map((p) => {
    const colores = new Map(variantes.filter((v) => v.prenda_id === p.id).map((v) => [v.color.id, v.color.toJSON()]));
    const suyas = fotos.filter((f) => f.prenda_id === p.id);
    return {
      id: p.id, slug: p.slug, nombre: p.nombre, precio: Number(p.precio), precio_anterior: aNumero(p.precio_anterior),
      // Primero una foto general; si no hay, la primera de algún color.
      foto: (suyas.find((f) => f.color_id === null) ?? suyas[0])?.url ?? null,
      colores: [...colores.values()],
      agotada: colores.size === 0,
    };
  });
}

/** ROP-19: otras prendas visibles de la misma categoría, las más nuevas primero. `excluir`: los otros colores (ya salen en "También en:"). */
async function relacionadas(prenda, visibles, excluir) {
  const rows = await Prenda.findAll({
    where: { categoria_id: prenda.categoria_id, activo: true, id: { [Op.notIn]: [prenda.id, ...excluir] } },
    attributes: ATRIBUTOS_TARJETA, order: ORDEN.novedades, limit: MAX_RELACIONADAS,
  });
  return visibles.has(prenda.categoria_id) ? tarjetas(rows) : [];
}

/** Ficha (ROP-12): fotos por color, talles del grupo en orden y qué combinación hay. */
export async function detallePrenda(slug) {
  const visibles = await categoriasVisibles();
  const prenda = await Prenda.findOne({
    where: { slug, activo: true, categoria_id: visibles.map((c) => c.id) },
    include: [
      { model: MarcaRopa, as: "marca", attributes: ["id", "nombre"] },
      { model: GrupoTalle, as: "grupo_talle", attributes: ["id", "nombre"], include: [{ model: Talle, as: "talles", attributes: ["id", "nombre", "orden"] }] },
      { model: PrendaVariante, as: "variantes", attributes: ["id", "color_id", "talle_id", "disponible"], include: [{ model: ColorRopa, as: "color", attributes: ["id", "nombre", "hex", "hex2", "patron", "orden"] }] },
      { model: PrendaImagen, as: "imagenes", attributes: ["id", "color_id", "url", "orden"] },
    ],
    order: [
      [{ model: GrupoTalle, as: "grupo_talle" }, { model: Talle, as: "talles" }, "orden", "ASC"],
      [{ model: PrendaImagen, as: "imagenes" }, "orden", "ASC"],
    ],
  });
  if (!prenda) throw noExiste("Esta prenda no está disponible.");

  const porId = new Map(visibles.map((c) => [c.id, c]));
  const migas = [];
  for (let c = porId.get(prenda.categoria_id); c; c = porId.get(c.padre_id)) migas.unshift({ id: c.id, nombre: c.nombre });

  const datos = prenda.toJSON();
  // ROP-30: solo los que el visitante puede abrir.
  const otros = await otrosColores(datos, { activo: true, categoria_id: [...porId.keys()] });
  const colores = new Map(datos.variantes.map((v) => [v.color.id, v.color]));
  return {
    id: datos.id, slug: datos.slug, nombre: datos.nombre, descripcion: datos.descripcion,
    precio: Number(datos.precio), precio_anterior: aNumero(datos.precio_anterior), marca: datos.marca, migas,
    caracteristicas: await caracteristicasDe([datos.id]),
    colores: [...colores.values()].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)),
    // ROP-85: todos los talles del grupo; los que no hay (o no se cargaron) salen tachados.
    talles: datos.grupo_talle?.talles ?? [],
    variantes: datos.variantes.map(({ id, color_id, talle_id, disponible }) => ({ id, color_id, talle_id, disponible })),
    imagenes: datos.imagenes.map(({ id, color_id, url }) => ({ id, color_id, url })),
    otros_colores: otros.map(({ slug: s, color }) => ({ slug: s, color })),
    relacionadas: await relacionadas(datos, porId, otros.map((o) => o.id)),
  };
}
