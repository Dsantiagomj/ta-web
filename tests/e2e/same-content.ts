/**
 * El HTML de una página dinámica sin lo que cambia de una petición a otra con el mismo contenido.
 * Si una lectura del layout no está en caché (la primera visita tras arrancar o tras publicar),
 * React pinta los trozos en otro orden: numera distinto los `useId`, reparte de otra forma los
 * datos incrustados y pide las precargas y los scripts en otro sitio.
 *
 * `html` conserva todo lo demás tal cual (textos, atributos y qué id apunta a qué), y `data`, cada
 * texto de los datos incrustados, para que ahí tampoco se cuele nada.
 */
export function pageContent(page: string): { html: string; data: string[] } {
  const ids = new Map<string, string>()
  const html = page
    .replace(FLIGHT_SCRIPT, '')
    .replace(/<link rel="preload"[^>]*>/g, '')
    .replace(/<script src="[^"]*" async=""><\/script>/g, '')
    .replace(REACT_ID, (id) => {
      if (!ids.has(id)) ids.set(id, `_id${ids.size}_`)
      return ids.get(id)!
    })
  return { html, data: flightStrings(page) }
}

const REACT_ID = /_[SR]_[0-9a-zA-Z]+_/g
const FLIGHT_SCRIPT = /<script[^>]*>self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g

/** Los textos de los datos de React, sin repetir y sin las referencias entre filas (`$L2a`). */
function flightStrings(page: string): string[] {
  const flight = [...page.matchAll(FLIGHT_SCRIPT)]
    .map(([, chunk]) => (JSON.parse(chunk!) as [number, string?])[1] ?? '')
    .join('')
  const strings = flight
    .replace(REACT_ID, '_id_')
    .split('\n')
    .flatMap((row) => row.match(/"(?:[^"\\]|\\.)*"/g) ?? [])
  return [...new Set(strings)].filter((text) => !/^"\$L?[0-9a-f]+"$/.test(text)).sort()
}
