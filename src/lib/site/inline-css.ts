// Las hojas que van dentro del HTML y no en un archivo: las de una pieza que solo tienen algunas
// páginas de una ruta. Next junta en un archivo todo el CSS de una ruta, y una hoja más bloquea la
// primera pintura (docs/agents/nextjs.md, Three stylesheets per page at most).

/** Una hoja importada con `?raw`, sin comentarios ni sangrías. */
export const inlineCss = (sheet: string): string =>
  sheet
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};,]) ?/g, '$1')
    .trim()
