import type { Destination } from './destination'

// Los textos de las pantallas de /entrar (DESIGN.md, Account and Premium components). Los de
// los errores de /api/auth/* viven en src/lib/members/client/auth-strings.ts. «Tú», frases
// cortas, sin cifras de guías ni promesas de lo que aún no existe.
/** Para qué se entra, según de dónde se viene (destination.ts). */
const purpose: Record<Destination, string> = {
  comentarios: 'comentar',
  tablero: 'ver el tablero',
  intercambios: 'ver los intercambios de almas',
  juegos: 'salir en la clasificación de los juegos',
  grupo: 'unirte al grupo',
  guardadas: 'ver tus guías guardadas',
  cuenta: 'ver tu cuenta',
}

export const entrarStrings = {
  email: 'Correo',
  emailPlaceholder: 'tucorreo@ejemplo.com',
  password: 'Contraseña',
  repeatPassword: 'Repite la contraseña',
  show: 'Mostrar',
  hide: 'Ocultar',
  orWithEmail: 'o con tu correo',
  rule: 'Al menos 10 caracteres',
  ruleMissing: ' (te faltan)',
  checkingHuman: 'Comprobando que eres una persona…',
  verifiedNotice: 'Tu correo está verificado. Ya puedes entrar.',
  providerFailed:
    'No hemos podido entrar con ese servicio. Inténtalo otra vez o usa tu correo y tu contraseña.',
  // Discord con el correo de una cuenta que ya existe: no se une solo (social.ts).
  linkedNotice:
    'Ya tienes una cuenta con ese correo. Entra como lo haces siempre y vincula Discord desde tu perfil, en «Cuentas vinculadas».',
  // Una cuenta de Discord sin correo; Google siempre manda uno.
  noEmailNotice:
    'Tu cuenta de Discord no tiene un correo, así que no hemos podido entrar con ella. Añade un correo en Discord y verifícalo, o entra con Google o con tu correo y tu contraseña.',
  // LOCK-4: en el navegador cuya sesión cerró el límite de la cuenta gratis (prototipo
  // premium-bloqueos). `devices` viene de la configuración (`freeSessionLimit`).
  closedNotice: {
    title: 'Cerramos tu sesión en este dispositivo',
    body: (devices: number) =>
      `Entraste desde otro, y la cuenta gratis tiene la sesión abierta en ${
        devices === 1 ? 'uno solo' : devices
      } a la vez. Lo que marcaste aquí sin guardar sigue en este navegador: entra otra vez para subirlo.`,
    lock: 'Con Premium, en todos tus dispositivos.',
  },
  betaNotice:
    'Estamos en una beta cerrada: solo pueden crear cuenta y entrar las personas invitadas.',
  google: 'Continuar con Google',
  discord: 'Continuar con Discord',
  providersLabel: 'Continuar con otro servicio',
  // La etiqueta sobre el botón con el que se entró la última vez.
  lastUsed: 'Último usado',
  // Entrar con Google o Discord también crea la cuenta: el aviso hace de aceptación.
  socialConsent: {
    before: 'Al continuar con Google o Discord aceptas ',
    terms: 'los términos',
    between: ' y ',
    privacy: 'la política de privacidad',
    after: '.',
  },

  signIn: {
    title: 'Entrar',
    lead: 'Guarda tu progreso y llévalo a cualquier navegador. Todo lo que ya usas sigue siendo gratis.',
    leadFor: (to: Destination) => `Entra para ${purpose[to]}. Después sigues donde ibas.`,
    submit: 'Entrar',
    pending: 'Entrando…',
    forgot: '¿Olvidaste tu contraseña?',
    noAccount: '¿Aún no tienes cuenta?',
    createOne: 'Crea una',
    alertLead: 'No hemos podido entrar.',
  },
  signUp: {
    title: 'Crear cuenta',
    lead: 'Es gratis. Con ella guardas tu progreso fuera de este navegador.',
    leadFor: (to: Destination) =>
      `Crea tu cuenta para ${purpose[to]}. Es gratis, y después sigues donde ibas.`,
    submit: 'Crear cuenta',
    pending: 'Creando tu cuenta…',
    haveAccount: '¿Ya tienes cuenta?',
    enter: 'Entra',
    // El nombre que se ve hasta que lo cambia en su perfil: nunca sale del correo.
    defaultName: 'Miembro',
    // El tope diario de registros con correo (sign-up-cap.ts). Sin cifras.
    closed: {
      useProviders: (providers: string) => `Crea tu cuenta con ${providers}.`,
      emailTomorrow: 'Hoy ya no quedan registros con correo y contraseña; mañana vuelven.',
      lead: 'Hoy ya no quedan registros con correo y contraseña.',
      tomorrow: 'Vuelve a intentarlo mañana.',
    },
    // Demasiados registros seguidos desde la misma conexión: Google y Discord no esperan.
    busy: (providers: string) =>
      `Hay muchos registros seguidos desde tu conexión. Crea tu cuenta con ${providers}, o espera unos minutos.`,
  },
  // Lo que el arte de antes decía al crear la cuenta, ahora en el formulario: en el teléfono también.
  signUpFacts: [
    'Tu cuenta gratis guarda el progreso de un personaje.',
    'Nunca te pedimos la contraseña de Dofus.',
    'Puedes borrar tu cuenta cuando quieras.',
  ],

  // La escena (scene/): dónde estás y lo que dice quien te espera. Nada que el formulario no diga ya,
  // y sin dar por hecho quién lee.
  scene: {
    place: {
      gate: 'Taberna Prohibida, Pandala',
      temple: 'Templo Celeste, Incarnam',
      mailbox: 'Castillo de Kontatrás, Frigost',
      keys: 'Amo de las llaves, Lago de Cania',
    },
    gate: 'Alto ahí. ¿Quién eres?',
    gateFor: {
      comentarios: '¿Quieres comentar? Dime quién eres.',
      tablero: '¿Vas al tablero? Dime quién eres.',
      intercambios: '¿Vienes a cambiar almas? Dime quién eres.',
      juegos: '¿A los juegos? Dime quién eres.',
      grupo: '¿Te espera tu grupo? Dime quién eres.',
      guardadas: '¿Por tus guías guardadas? Dime quién eres.',
      cuenta: '¿Vienes a tu cuenta? Dime quién eres.',
    } satisfies Record<Destination, string>,
    temple: '¿Primera vez por aquí? Empezamos con un personaje.',
    mailbox: '¡Pío! Ya está en tu buzón.',
    keys: '¿Otra llave perdida? Te mando una nueva.',
    lookMail: '¡Pío! Mira tu correo.',
    newKey: 'Elige una que no uses en otro sitio.',
    keyChanged: 'Lista. La vieja ya no abre.',
    keyExpired: 'Esa llave ya no abre nada.',
    notLooking: 'Escribe, que no miro.',
    neverDofus: 'No miro. Y la de Dofus no se la des a nadie.',
    shown: 'Ojo, que así se ve.',
    willSend: 'Ahí te mando un enlace para activarla.',
    deleteAnytime: 'Y la puedes borrar cuando quieras.',
    missing: 'Te falta algo.',
    wrong: 'Con esos datos no puedo abrirte.',
    failed: 'Ahora mismo no puedo abrirte.',
    slowDown: 'Uno por uno, por favor.',
    verified: 'Ya estás en la lista. Pasa.',
    otherDoor: 'Te vi entrar por otra puerta.',
    noProvider: 'Por ahí hoy no se puede.',
    known: 'A ti ya te conozco.',
    arrive: {
      tavern: '¡Volviste! Sigue donde ibas.',
      nidas: 'Al tablero. Adelante.',
      fair: '¿Una partida?',
      otomai: 'A ver qué almas traes.',
    },
  },

  checkEmail: {
    eyebrow: 'Un paso más',
    title: 'Revisa tu correo',
    sentTo: 'Te hemos enviado un enlace a ',
    open: '. Ábrelo para activar tu cuenta.',
    noAddress: 'Te hemos enviado un enlace para activar tu cuenta. Ábrelo desde tu correo.',
    spam: 'Si no lo ves, mira en la carpeta de spam.',
    betaWait:
      'Si tu correo está en la lista de la beta, el mensaje llega en unos minutos. Si no, no recibirás nada.',
    resend: 'Reenviar el correo',
    resending: 'Reenviando…',
    resent: 'Listo. Te hemos enviado otro correo.',
    resendIn: (seconds: number) =>
      `(en ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')})`,
    another: 'Usar otro correo',
  },

  reset: {
    title: 'Recuperar contraseña',
    lead: 'Escribe tu correo y te enviamos un enlace para elegir otra contraseña.',
    submit: 'Enviar el enlace',
    pending: 'Enviando…',
    back: 'Volver a entrar',
    sentTitle: 'Revisa tu correo',
    sentBefore: 'Si hay una cuenta con ',
    sentAfter: ', te hemos enviado un enlace para elegir otra contraseña.',
  },

  newPassword: {
    title: 'Nueva contraseña',
    lead: 'Elige una contraseña que no uses en otro sitio. Al guardarla cerramos tus sesiones en los demás dispositivos.',
    field: 'Contraseña nueva',
    submit: 'Guardar contraseña',
    pending: 'Guardando…',
    doneTitle: 'Contraseña cambiada',
    doneLead:
      'Ya puedes entrar con la nueva. Hemos cerrado tus sesiones en los demás dispositivos, por seguridad.',
    enter: 'Entrar',
    expiredTitle: 'Este enlace ya no sirve',
    expiredLead: 'Ha caducado o ya lo usaste. Pide uno nuevo y te lo enviamos otra vez.',
    askAgain: 'Pedir un enlace nuevo',
    backToSignIn: 'Volver a entrar',
  },

  errors: {
    emailRequired: 'Escribe tu correo.',
    passwordRequired: 'Escribe tu contraseña.',
    passwordShort: 'Usa al menos 10 caracteres.',
    repeatRequired: 'Repite la contraseña.',
    repeatMismatch: 'Las contraseñas no coinciden. Escríbela igual en las dos casillas.',
    termsRequired: 'Marca la casilla para crear tu cuenta.',
  },
} as const
