// Los textos de las guías guardadas y sin conexión (PREM-14; DESIGN.md, Saved guides),
// aprobados con el prototipo guias-sin-conexion (2026-12-17). `alert`: los avisos de guías
// (PREM-13), del prototipo avisos-guias, variante B.
export const offlineUiStrings = {
  save: {
    save: 'Guardar',
    saving: 'Guardando…',
    saved: 'Guardada',
    ready: 'Lista sin conexión en este dispositivo',
    lock: 'Guardar guías para leerlas sin conexión es de Premium.',
    lockLabel: 'Guardar es de Premium',
  },
  alert: {
    lead: 'Torre actualizó esta guía el',
    tail: ', después de tu última visita.',
    what: 'Qué cambió:',
    tag: 'Actualizada',
  },
  toast: {
    saved: 'Guardada. Ya puedes leerla sin conexión en este dispositivo.',
    savedOnline: 'Guardada en tu cuenta.',
    removed: 'Quitada de tus guías guardadas.',
    deviceOn: 'Descargando tus guías en este dispositivo.',
    deviceOff: 'Borramos las copias de este dispositivo. Tu lista sigue en tu cuenta.',
    limit: 'Ya tienes el máximo de guías guardadas. Quita alguna para guardar otra.',
    failed: 'No pudimos guardarla. Revisa tu conexión e inténtalo otra vez.',
    removeFailed: 'No pudimos quitarla. Revisa tu conexión e inténtalo otra vez.',
  },
  page: {
    eyebrow: 'Tu cuenta',
    title: 'Guías guardadas',
    lead: 'Las guías que guardas se leen sin conexión: en el celular con mala señal o en una segunda pantalla mientras juegas.',
    device: 'Sin conexión en este dispositivo',
    hint: 'Cada dispositivo guarda su propia copia. Cuando Torre cambia una guía, la copia se actualiza sola la próxima vez que tengas internet.',
    unsupported:
      'Este navegador no puede guardar copias sin conexión. Tu lista sigue en tu cuenta.',
    listTitle: 'Tus guías',
    loading: 'Cargando tus guías…',
    loadFailed: 'No pudimos cargar tu lista. Revisa tu conexión e inténtalo otra vez.',
    empty:
      'Aún no guardas ninguna guía. Pulsa «Guardar» bajo el título de cualquier guía y aparecerá aquí.',
    offline: 'Sin conexión',
    downloading: 'Descargando',
    onlineOnly: 'Solo con conexión',
    subtitle: (zone: string | null, level: number | null) =>
      [zone && `Misión de ${zone}`, level && `Nivel ${level}`].filter(Boolean).join(' - '),
    remove: 'Quitar',
    removeLabel: (title: string) => `Quitar «${title}» de tus guías guardadas`,
    lockTitle: 'Guardar guías para leerlas sin conexión es de Premium',
    lockBody:
      'Guarda las guías que estás haciendo y ábrelas sin internet, en el celular o en una segunda pantalla. Cuando Torre las cambia, tu copia se actualiza sola.',
    lapsedTitle: 'Tu Premium terminó',
    lapsedBody:
      'Borramos las copias de este dispositivo. Tu lista sigue en tu cuenta: si vuelves a Premium, se descargan otra vez.',
  },
  fallback: {
    title: 'Esta página no está guardada',
    lead: 'Sin internet solo se abren las guías que guardaste en este dispositivo.',
    listTitle: 'Tus guías sin conexión',
    empty:
      'No tienes guías guardadas en este dispositivo. Cuando vuelvas a tener internet, pulsa «Guardar» en las guías que quieras llevar contigo.',
    retry: 'Volver a intentarlo',
    /** La red volvió con la página abierta. */
    backTitle: 'Ha vuelto la conexión',
    backLead: 'Ya puedes abrir la página que buscabas.',
    open: 'Abrir la página',
  },
} as const
