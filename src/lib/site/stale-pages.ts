// Lo que escribe un script (`payload run`) no llega a las páginas que ya guardó el servidor: Next
// apunta las etiquetas caducadas en la memoria de su proceso, y el script es otro. Aquí se apunta
// que algo público cambió sin caducar nada, para que el script lo diga al terminar
// (scripts/stale-pages-notice.ts). En el servidor nadie lo lee.

let stale = false

/** Algo que se ve en la web cambió y este proceso no pudo caducar las páginas que lo enseñan. */
export function noteStalePages(): void {
  stale = true
}

export function pagesLeftStale(): boolean {
  return stale
}
