// Los textos del buscador, aparte de strings.ts: solo los lee lo de dentro de la ventana, que baja
// al abrirla, y no el trozo del botón, que viaja en cada página con Premium (cuentas-peso.spec.ts).

/** El buscador de la ventana de la guía: abre otra guía en la misma ventana (SearchPanel.tsx). */
export const overlaySearchStrings = {
  open: 'Buscar otra guía',
  title: 'Buscar una guía',
  close: 'Cerrar el buscador',
  label: 'Nombre de la misión',
  placeholder: 'Nombre de la misión',
  hint: 'Escribe el nombre de una misión: su guía se abre aquí mismo, sin cerrar la ventana.',
  short: 'Escribe una letra más.',
  loading: 'Cargando las guías…',
  failed: 'No se pudieron cargar las guías.',
  retry: 'Reintentar',
  none: (query: string) => `Ninguna guía se llama «${query}».`,
  many: 'Hay muchas más: sigue escribiendo.',
  results: 'Guías',
  /** Las guías que ya pasaron por la ventana, para volver a ellas. */
  here: 'En esta ventana',
  current: 'Abierta',
  /** La guía por la que se abrió la ventana. */
  page: 'La de la página',
  opening: 'Abriendo…',
  back: 'En el paso 1, «Anterior» vuelve a la guía de antes.',
  /** En la ventana de la checklist. */
  checklistHint:
    'Escribe el nombre de una misión: su guía se abre encima de la checklist, que te espera donde la dejaste.',
  returnTo: 'Volver a la checklist',
}
