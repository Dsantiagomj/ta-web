// Los textos de /cuenta/privacidad (DESIGN.md, `/cuenta`, Privacidad). Un solo sitio, sin cifras.

/** Lo que, además, se puede haber escrito: con el tablero o los intercambios encendidos. */
export type Written = { board?: boolean; trades?: boolean }

// Lo que borra `deleteAccountData` (src/lib/members/account-data.ts).
const removedItems = ({ board, trades }: Written) => [
  'tu perfil y tus cuentas vinculadas,',
  'tus personajes y todo su progreso,',
  'tus notas, tus guías guardadas y tus grupos,',
  'tus comentarios en las guías,',
  ...(board ? ['tus anuncios y mensajes del tablero,'] : []),
  ...(trades ? ['tus intercambios de almas, también los que están en marcha,'] : []),
  'tus sesiones abiertas,',
  'el progreso guardado en este navegador.',
]

export const privacidadStrings = {
  sessions: {
    title: 'Sesiones abiertas',
    intro:
      'Estos son los dispositivos donde tu cuenta tiene la sesión abierta. Si no reconoces alguno, ciérralas todas y cambia tu contraseña.',
    // El límite de dispositivos de cada plan (prototipo premium-bloqueos). `devices` viene de la
    // configuración (`freeSessionLimit`), nunca escrito aquí.
    leadFree: (devices: number) =>
      `Con la cuenta gratis puedes tener la sesión abierta en ${devices} ${
        devices === 1 ? 'dispositivo' : 'dispositivos'
      } a la vez. Si entras en otro, cerramos la del más antiguo.`,
    leadPremium: 'Con Premium puedes tener la sesión abierta en todos tus dispositivos.',
    lock: 'Sin límite de dispositivos con Premium.',
    listLabel: 'Sesiones abiertas',
    current: 'Esta sesión',
    lastActive: (date: string) => `Última actividad: ${date}`,
    empty: 'No hay sesiones abiertas.',
    unknownDevice: 'Dispositivo desconocido',
    signOutAll: 'Cerrar sesión en todos',
    dialogTitle: '¿Cerrar sesión en todos los dispositivos?',
    dialogBody:
      'Se cierran todas las sesiones, también la de este navegador, y tendrás que volver a entrar. El progreso de este navegador se borra; sigue guardado en tu cuenta.',
    confirm: 'Cerrar todas las sesiones',
    pending: 'Cerrando…',
    cancel: 'Cancelar',
    progressNotSent: 'No pudimos guardar tu progreso. Revisa tu conexión e inténtalo otra vez.',
    failed: 'No hemos podido cerrar las sesiones. Inténtalo otra vez en un momento.',
  },
  // A quién bloqueó en el tablero de anuncios (C1).
  blocked: {
    title: 'Personas bloqueadas',
    intro:
      'No ves sus anuncios ni sus mensajes en el tablero, y no pueden responder a los tuyos. No saben que las bloqueaste.',
    // Con los intercambios de almas encendidos, el bloqueo vale también en ellos.
    introTrades:
      'No ves sus anuncios, sus mensajes ni sus almas, y no pueden responder a los tuyos ni ofrecerte cambios. No saben que las bloqueaste.',
    since: (date: string) => `Desde el ${date}`,
    /** Quien borró el personaje por el que se le bloqueó. */
    deleted: 'Un personaje borrado',
    unblock: 'Desbloquear',
    // Sin nombre puede haber varias: las distingue la fecha.
    unblockLabel: (name: string | null, date: string) =>
      `Desbloquear a ${name ?? `un personaje borrado, desde el ${date}`}`,
    pending: 'Desbloqueando…',
    done: (name: string | null) => `Desbloqueaste a ${name ?? 'un personaje borrado'}.`,
    failed: 'No hemos podido desbloquear a esta persona. Inténtalo otra vez en un momento.',
  },
  // El código del correo que piden «Descargar mis datos» y «Eliminar la cuenta» (SA-03).
  code: {
    ask: (email: string) =>
      `Para confirmar que eres tú, te mandaremos un código de seis cifras a ${email}.`,
    send: 'Enviarme el código',
    sending: 'Enviando…',
    label: 'Código del correo',
    sentTo: (email: string) =>
      `Te lo mandamos a ${email}. Caduca en diez minutos y solo sirve una vez.`,
    resend: 'Enviar otro código',
    rateLimited: 'Has pedido muchos códigos seguidos. Espera unos minutos e inténtalo otra vez.',
    signedOut: 'Tu sesión ya no está abierta. Entra otra vez para continuar.',
    failed: 'No hemos podido enviar el código. Inténtalo otra vez en un momento.',
  },
  data: {
    title: 'Tus datos',
    // Lo que lleva el archivo: `AccountExport` (src/lib/members/account-data.ts).
    intro: ({ board, trades }: Written) =>
      `Descarga todo lo que guardamos de ti en un archivo JSON: tu perfil, tus personajes, tu progreso, tus notas, tus guías guardadas, tus grupos, tus comentarios${
        board ? ', lo que escribiste en el tablero' : ''
      }${
        trades ? ', las almas que ofreces, tus intercambios con lo que escribiste en ellos' : ''
      } y tus sesiones. Nunca incluye contraseñas ni claves de acceso.`,
    download: 'Descargar mis datos',
    pending: 'Preparando el archivo…',
    done: 'Archivo descargado.',
    codeInvalid: 'El código no es correcto o ya caducó. Revisa el correo o pide otro.',
    // También salta tras varios códigos equivocados, no solo por descargar mucho.
    rateLimited: 'Demasiados intentos seguidos. Espera unos minutos e inténtalo otra vez.',
    signedOut: 'Tu sesión ya no está abierta. Entra otra vez para descargar tus datos.',
    failed: 'No hemos podido preparar el archivo. Inténtalo otra vez en un momento.',
  },
  remove: {
    title: 'Eliminar la cuenta',
    intro:
      'Borramos tu cuenta, tus personajes, tu progreso y todo lo que guardaste o escribiste aquí. No se puede deshacer, y el progreso guardado en este navegador también se borra.',
    open: 'Eliminar mi cuenta…',
    dialogTitle: 'Eliminar tu cuenta',
    lead: 'Esto borra para siempre:',
    items: removedItems,
    undone: 'No hay forma de recuperarlo después.',
    emailLabel: (email: string) => `Escribe ${email} para confirmar`,
    emailPlaceholder: 'Tu correo',
    cancel: 'Cancelar',
    confirm: 'Eliminar para siempre',
    pending: 'Eliminando…',
    signInAgain: 'Entrar otra vez',
    errors: {
      email_mismatch: 'Ese no es el correo de tu cuenta. Escríbelo tal como aparece arriba.',
      code_invalid: 'El código no es correcto o ya caducó. Revisa el correo o pide otro.',
      rate_limited: 'Demasiados intentos seguidos. Espera unos minutos e inténtalo otra vez.',
      signed_out: 'Tu sesión ya no está abierta. Entra otra vez para continuar.',
      generic: 'No hemos podido eliminar la cuenta. Inténtalo otra vez en un momento.',
    },
  },
} as const

export type RemoveErrorCode = keyof typeof privacidadStrings.remove.errors
