// La barra fija del móvil de la guía de misión (propuesta D, DESIGN.md, Quest guide: Mobile
// bar). Solo la lógica de cuándo se esconde, sin DOM, para probarla sola.

/**
 * La barra se esconde cuando se ve el final de la guía (o ya se pasó de él: la tarjeta tiene el
 * mismo botón) y cuando la misión ya está hecha.
 */
export function dockHidden({ endReached, done }: { endReached: boolean; done: boolean }): boolean {
  return endReached || done
}

/** El final llegó si la tarjeta toca la pantalla o ya quedó por encima de ella. */
export function endReached(box: { isIntersecting: boolean; top: number }): boolean {
  return box.isIntersecting || box.top < 0
}
