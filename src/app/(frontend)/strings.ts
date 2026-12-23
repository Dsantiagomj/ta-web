export const notFoundStrings = {
  title: 'Página no encontrada',
  lead: 'Esta dirección no lleva a ninguna guía ni página del sitio.',
  home: 'Volver a la portada',
}

export const errorStrings = {
  title: 'Algo ha fallado',
  lead: 'La página no se ha podido cargar. Vuelve a intentarlo; si sigue sin cargar, vuelve en un rato.',
  retry: 'Volver a intentarlo',
  home: 'Volver a la portada',
  // Sin red (`navigator.onLine === false`): el service worker sirve las guías guardadas.
  offlineTitle: 'Sin conexión',
  offlineLead: 'No hay conexión a internet. Cuando vuelva, inténtalo de nuevo.',
  // Con alguna guía guardada en este navegador.
  offlineSavedLead:
    'No hay conexión a internet. Cuando vuelva, inténtalo de nuevo; mientras, tus guías guardadas se pueden leer sin conexión.',
  saved: 'Ver mis guías guardadas',
  // global-error.tsx: falló el propio layout, así que no hay cabecera ni portada que ofrecer.
  documentTitle: 'Algo ha fallado · Torrente Arcano',
  reload: 'Volver a cargar',
}
