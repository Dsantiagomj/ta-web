// Los textos del botón «Encima del juego» y de abrir su ventana. Aparte de strings.ts, que es lo de
// dentro: el botón baja en cada visita con Premium, y la ventana, solo al acercarse a él.
export const overlayButtonStrings = {
  open: 'Encima del juego',
  openGuide: 'Abrir la guía en una ventana pequeña encima del juego',
  openChecklist: 'Abrir la checklist en una ventana pequeña encima del juego, una misión a la vez',
  openDofus: 'Abrir el camino en una ventana pequeña encima del juego, una misión a la vez',
  openSouls: 'Abrir las almas en una ventana pequeña encima del juego',
  /** Bajo «Encima del juego», en su botón con dibujo. */
  lead: 'La guía en una ventana mientras juegas',
  openNow: 'Abierta: pulsa para ir a ella',
  focus: 'Ir a la ventana encima del juego',
  blocked:
    'El navegador no dejó abrir la ventana. Permite las ventanas emergentes de este sitio y vuelve a probar.',
  /** Si lo de dentro de la ventana no pudo bajar (sin red). */
  failed: 'No pudimos abrir la ventana. Revisa tu conexión e inténtalo otra vez.',
  windowTitle: (title: string) => `${title} · Encima del juego`,
}
