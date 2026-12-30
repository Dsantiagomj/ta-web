// Los textos de la ventana de un Dofus (DofusWindow.tsx), aparte de strings.ts: solo los lee lo de dentro
// de la ventana, que baja al acercarse a su botón. Los que son iguales salen de strings.ts.
export const dofusOverlayStrings = {
  where: (n: number, total: number) => `Misión ${n} de ${total}`,
  /** Bajo el botón de la página, con la ventana abierta. */
  openAt: (n: number, total: number) => `Abierta en la misión ${n} de ${total}`,
  /** Al pasar a la primera misión de otro logro. */
  nowStop: (name: string) => `Ahora: ${name}`,
  allDone: (dofus: string) => `¡${dofus} completo!`,
  /** La lista del Dofus entero; la de cada misión va en su guía. */
  needs: 'Necesitarás en todo el camino',
  dots: 'Misiones del logro',
  searchHint:
    'Escribe el nombre de una misión: su guía se abre encima del camino, que te espera donde lo dejaste.',
  returnTo: 'Volver al camino',
}
