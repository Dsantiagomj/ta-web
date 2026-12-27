// Textos del personaje: /cuenta/personaje y la primera vez (/cuenta/bienvenida).
import { PREMIUM_PROFILE_LIMIT } from '@/lib/members/client/character'

const premiumFull = `Llegaste al máximo de ${PREMIUM_PROFILE_LIMIT} personajes.`

export const personajeStrings = {
  title: 'Tus personajes',
  leadFree: 'Tu progreso se guarda con tu personaje.',
  leadMany: 'Cada personaje guarda su progreso por separado.',
  slotLock: 'Tener más de un personaje es de Premium. Cada uno lleva su propio progreso.',
  /** Con Premium y el tope lleno, en el sitio de «Crear otro personaje» (SA-10). */
  premiumFull,
  add: 'Crear otro personaje',
  addedNotice: 'Personaje creado.',
  lapsedTitle: 'Tu Premium terminó',
  lapsedNote: (name: string) =>
    `Tus personajes extra se pueden ver, pero no editar. ${name}, el primero que creaste, sigue como siempre. Si vuelves a Premium, recuperas el control de todos.`,
  readOnly: 'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
  edit: 'Editar personaje',
  nameLabel: 'Nombre del personaje',
  namePlaceholder: 'Como se llama en el juego',
  nameHint: 'Hasta 40 caracteres.',
  serverLabel: 'Servidor',
  serverPlaceholder: 'Escoge tu servidor',
  genderLegend: 'Sexo',
  genders: { m: 'Hombre', f: 'Mujer' },
  breedLegend: 'Clase',
  previewName: 'Tu personaje',
  save: 'Guardar',
  saving: 'Guardando…',
  cancel: 'Cancelar',
  saved: 'Personaje guardado.',
  create: 'Crear personaje',
  creating: 'Creando…',
  createTitle: 'Crea tu personaje',
  createLead: 'Ponle nombre, escoge su servidor, su sexo y su clase.',
  welcome: {
    eyebrow: 'Tu cuenta está lista',
    title: 'Crea tu personaje',
    lead: 'Es tu cara en la Torre: sale en tu cuenta y, más adelante, junto a tu progreso. Puedes cambiarlo cuando quieras.',
    later: 'Más tarde',
  },
  /** Con Premium, después del primer personaje: traer sus misiones (/cuenta/importar). */
  offer: {
    eyebrow: 'Personaje creado',
    title: '¿Ya tienes misiones hechas?',
    lead: (name: string) =>
      `Sube capturas de tus misiones terminadas en Dofus y las marcamos en «${name}».`,
    whenever: 'También puedes hacerlo otro día, desde Cuenta › Personajes.',
    go: 'Importar desde Dofus',
    later: 'Más tarde',
  },
  errors: {
    invalid_name: 'El nombre debe tener entre 1 y 40 caracteres, sin saltos de línea.',
    missing_server: 'Escoge el servidor de tu personaje.',
    missing_breed: 'Escoge la clase de tu personaje.',
    invalid_server: 'Ese servidor no existe. Recarga la página y escoge otro.',
    invalid_gender: 'Escoge hombre o mujer.',
    invalid_breed: 'Esa clase no existe. Recarga la página y escoge otra.',
    unauthorized: 'Tu sesión terminó. Entra otra vez para guardar.',
    rate_limited: 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.',
    profile_limit: 'Ya tienes un personaje.',
    premium_profile_limit: premiumFull,
    profile_read_only:
      'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
    generic: 'No pudimos guardar tu personaje. Inténtalo otra vez.',
  },
  /** UX-02: las importaciones que se pueden deshacer y lo apartado en este navegador. */
  imports: {
    title: 'Importaciones',
    fromDofus: 'Importar desde Dofus',
    fromDofusText: 'Sube capturas de tus misiones terminadas y las marcamos en tu personaje.',
    fromDofusGo: 'Importar',
    fromDofusLock: 'Importar tus misiones desde Dofus es de Premium.',
    lead: 'Lo que trajiste a tus personajes. Puedes deshacerlo durante 30 días; lo que cambiaste después se queda.',
    listLabel: 'Importaciones recientes',
    into: (name: string) => `En «${name}»`,
    when: (date: string) => `Importado el ${date}`,
    undone: (date: string) => `Deshecha el ${date}`,
    undo: 'Deshacer la importación',
    undoTitle: '¿Deshacer esta importación?',
    undoBody: (name: string) =>
      `Las marcas que trajo vuelven a como estaban en «${name}». Lo que cambiaste después se queda.`,
    undoConfirm: 'Deshacer',
    undoPending: 'Deshaciendo…',
    cancel: 'Cancelar',
    undoneOk: 'Importación deshecha.',
    undoGone: 'Esta importación ya no se puede deshacer.',
    undoFailed: 'No pudimos deshacerla. Inténtalo otra vez.',
    stashTitle: 'Progreso de este navegador',
    stashText:
      'Lo que había en este navegador antes de entrar sigue aquí, fuera de tu cuenta. Si cierras sesión, vuelve a ser el progreso del navegador.',
    stashImport: 'Importar a un personaje',
    stashDialogTitle: '¿A qué personaje lo llevamos?',
    stashHint: 'Puedes deshacerlo aquí durante 30 días.',
    stashConfirm: 'Importar',
    stashPending: 'Importando…',
    stashOk: (name: string) => `Listo, el progreso de este navegador está en «${name}».`,
    stashFailed: 'No pudimos importarlo. Sigue en este navegador; inténtalo otra vez.',
    stashReadOnly: (name: string) =>
      `«${name}» ya no guarda progreso sin Premium. Sigue en este navegador; elige otro personaje.`,
    stashFull: (name: string) =>
      `«${name}» ya no tiene sitio para más progreso. Sigue en este navegador; elige otro personaje.`,
    session: 'Tu sesión ya no vale. Entra otra vez.',
  },
} as const
