
const nombreDe = (lista, id) => lista?.find((x) => x.id === id)?.nombre;

/**
 * ROP-89: los filtros puestos, cada uno con su texto. Mientras cargan las opciones (o si el valor de la URL
 * ya no existe) se muestra solo el tipo de filtro, así igual se puede quitar.
 */
export function filtrosElegidos(filtros, opciones, caracteristicas) {
  const lista = [];
  if (filtros.q) lista.push({ campo: "q", texto: `“${filtros.q}”` });
  if (filtros.ofertas === "1") lista.push({ campo: "ofertas", texto: "Solo ofertas" });
  if (filtros.color) {
    const color = nombreDe(opciones?.colores, Number(filtros.color));
    lista.push({ campo: "color", texto: color ? `Color: ${color}` : "Color" });
  }
  if (filtros.talle) {
    const talle = nombreDe(opciones?.grupos_talle.flatMap((g) => g.talles), Number(filtros.talle));
    lista.push({ campo: "talle", texto: talle ? `Talle ${talle}` : "Talle" });
  }
  const todas = opciones?.caracteristicas.flatMap((g) => g.caracteristicas);
  for (const id of caracteristicas) lista.push({ campo: "car", valor: id, texto: nombreDe(todas, id) ?? "Característica" });
  if (filtros.marca) lista.push({ campo: "marca", texto: nombreDe(opciones?.marcas, Number(filtros.marca)) ?? "Marca" });
  return lista;
}
