// Los textos de /cuenta/privacidad (DESIGN.md, `/cuenta`, Privacidad). Un solo sitio, sin cifras.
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
  data: {
    title: 'Tus datos',
    intro:
      'Descarga todo lo que guardamos de ti en un archivo JSON: tu perfil, tus personajes, tu progreso y tus sesiones. Nunca incluye contraseñas ni claves de acceso.',
    download: 'Descargar mis datos',
    pending: 'Preparando el archivo…',
    done: 'Archivo descargado.',
    rateLimited:
      'Has pedido el archivo muchas veces seguidas. Espera un minuto e inténtalo otra vez.',
    signedOut: 'Tu sesión ya no está abierta. Entra otra vez para descargar tus datos.',
    failed: 'No hemos podido preparar el archivo. Inténtalo otra vez en un momento.',
  },
  remove: {
    title: 'Eliminar la cuenta',
    intro:
      'Borramos tu cuenta, tus personajes y tu progreso. No se puede deshacer, y el progreso guardado en este navegador también se borra.',
    open: 'Eliminar mi cuenta…',
    dialogTitle: 'Eliminar tu cuenta',
    lead: 'Esto borra para siempre:',
    items: [
      'tu perfil y tus cuentas vinculadas,',
      'tus personajes y todo su progreso,',
      'tus sesiones abiertas,',
      'el progreso guardado en este navegador.',
    ],
    undone: 'No hay forma de recuperarlo después.',
    emailLabel: (email: string) => `Escribe ${email} para confirmar`,
    emailPlaceholder: 'Tu correo',
    passwordLabel: 'Tu contraseña',
    freshNote:
      'Entraste con Google o Discord. Si tu sesión tiene más de diez minutos, tendrás que volver a entrar antes de borrar la cuenta.',
    cancel: 'Cancelar',
    confirm: 'Eliminar para siempre',
    pending: 'Eliminando…',
    signInAgain: 'Entrar otra vez',
    errors: {
      email_mismatch: 'Ese no es el correo de tu cuenta. Escríbelo tal como aparece arriba.',
      password_required: 'Escribe tu contraseña para confirmar.',
      wrong_password: 'La contraseña no es correcta.',
      reauth_required:
        'Tu sesión tiene más de diez minutos. Entra otra vez y vuelve aquí para eliminar la cuenta.',
      rate_limited: 'Demasiados intentos seguidos. Espera unos minutos e inténtalo otra vez.',
      signed_out: 'Tu sesión ya no está abierta. Entra otra vez para continuar.',
      generic: 'No hemos podido eliminar la cuenta. Inténtalo otra vez en un momento.',
    },
  },
} as const

export type RemoveErrorCode = keyof typeof privacidadStrings.remove.errors
