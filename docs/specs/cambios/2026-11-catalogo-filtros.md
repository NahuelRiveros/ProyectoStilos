# Cambio: catálogo — subcategorías con prendas y filtros a la vista

| Estado | Pedido por | Fecha | Spec del módulo |
| --- | --- | --- | --- |
| Hecha | Dueño del proyecto | 2026-11-18 | [tienda_ropa/catalogo.md](../tienda_ropa/catalogo.md) |

## Por qué

Al entrar a "Mujer" aparecían 19 subcategorías en una fila (en escritorio se cortaban), muchas sin
prendas. Los filtros elegidos no se veían: solo había "Quitar filtros", que sacaba todos juntos. El
panel mostraba todo abierto y, en el celular, la portada y las marcas tapaban las prendas.

## Requisitos

| Código | Requisito |
| --- | --- |
| ROP-88 | Subcategorías con su cantidad de prendas; las vacías no aparecen. |
| ROP-89 | Etiquetas de los filtros puestos, cada una se saca sola; "Limpiar todo". |
| ROP-90 | Secciones plegables; en celular, hoja desde abajo con "Filtrar (n)" y "Ver N prendas". |
| ROP-91 | Portada y marcas solo en "Todo" sin filtros. |

## Diseño

- **API:** `GET /ropa/catalogo/categorias` suma `cantidad` a cada categoría: prendas activas de esa
  categoría y de las de adentro (las mismas que lista el catálogo). Regla pura `contarPorRama` en `reglas.js`.
- **Web:** `catalogo_page.jsx` usa `panel_filtros.jsx` (secciones con `<details>`), `filtros_activos.jsx`
  (etiquetas) y `filtros_elegidos.js` (arma el texto de cada filtro con las opciones de la categoría).

El inicio usa la misma `cantidad`: no muestra categorías principales sin prendas.
