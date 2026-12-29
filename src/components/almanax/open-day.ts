// El día abierto está en la dirección, `/almanax#2027-01-08`: así se comparte uno, y un enlace a
// otro lo cambia sin recargar.
const listeners = new Set<() => void>()

/** Avisa cuando se abre o se cierra un día; devuelve cómo dejar de escuchar. */
export function onOpenDay(changed: () => void): () => void {
  listeners.add(changed)
  window.addEventListener('hashchange', changed)
  return () => {
    listeners.delete(changed)
    window.removeEventListener('hashchange', changed)
  }
}

/** Abre un día, o cierra el que hay con `null`, sin dejar una entrada más en el historial. */
export function openDay(date: string | null): void {
  const url = date ? `#${date}` : location.pathname + location.search
  history.replaceState(history.state, '', url)
  for (const changed of listeners) changed()
}
