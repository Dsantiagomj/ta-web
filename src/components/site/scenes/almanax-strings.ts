// Los textos del Almanax de la cabecera. Llegan con sus días, no con la página.
export const almanaxSceneStrings = {
  today: (date: string) => `Hoy, ${date}`,
  change: (time: string) => `Cambia a las ${time} donde estás`,
  loading: 'Cargando los próximos días…',
  failed: 'No se pudieron cargar los días.',
  retry: 'Volver a intentarlo',
}
