// Los textos del Almanax de la cabecera. Llegan con sus días, no con la página.
export const almanaxSceneStrings = {
  today: (date: string) => `Hoy, ${date}`,
  /** «Cambia en 2 h 47 min», sin la parte que vale cero. */
  left: (minutes: number) => {
    const [h, min] = [Math.floor(minutes / 60), minutes % 60]
    return `Cambia en ${[h && `${h} h`, min && `${min} min`].filter(Boolean).join(' ')}`
  },
  loading: 'Cargando los próximos días…',
  failed: 'No se pudieron cargar los días.',
  retry: 'Volver a intentarlo',
}
