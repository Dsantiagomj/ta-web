// Los textos del diálogo de importar (DESIGN.md, First sign-in import dialog).
export const importStrings = {
  title: 'Traer tu progreso de este navegador',
  lead: 'Esto es lo que encontramos guardado aquí. Elige qué llevar a tu cuenta.',
  rows: 'Lo que encontramos',
  all: 'Lo que hay en este navegador',
  other: 'Otras marcas de este navegador',
  legacy: 'También hay progreso de las checklists antiguas. Se trae al abrir su checklist.',
  saveTo: (name: string) => `Se guarda en tu personaje «${name}».`,
  targets: '¿En qué personaje lo guardamos?',
  undoHint: 'Puedes deshacerlo durante 30 días en Cuenta › Personaje.',
  readOnly: (name: string) => `«${name}» ya no guarda progreso sin Premium. Elige otro personaje.`,
  readOnlyLast: (name: string) => `«${name}» ya no guarda progreso sin Premium.`,
  readOnlyText: 'No hemos borrado nada de este navegador; te lo ofreceremos otra vez al entrar.',
  promise: 'No borramos nada de este navegador hasta que tu cuenta confirme que lo ha recibido.',
  skip: 'No importar',
  confirm: 'Importar lo seleccionado',
  uploading: 'Subiendo tu progreso',
  uploadingLabel: 'Progreso de la subida',
  done: 'Listo, tu progreso está en tu cuenta',
  next: 'Seguir',
  failed: 'No pudimos subir tu progreso',
  failedText:
    'No hemos borrado nada de este navegador. Revisa tu conexión e inténtalo otra vez; si cierras la página, se reintenta al abrir la siguiente.',
  full: 'No queda espacio en este navegador',
  fullText:
    'No hemos borrado nada. Para llevar tu progreso a tu cuenta, abre «Copia de seguridad» en una checklist, descarga la copia y restáurala en otro navegador con la sesión iniciada.',
  session: 'Tu sesión ya no vale. Entra otra vez; tu progreso sigue en este navegador.',
  retry: 'Intentarlo otra vez',
  declined:
    'Empiezas desde cero. Lo de este navegador sigue aquí; te preguntaremos antes de borrarlo al cerrar sesión.',
  signOutTitle: 'Tienes progreso que no está en tu cuenta',
  signOutText:
    'Al cerrar sesión borramos el progreso de este navegador. Lo que no importaste se perdería.',
  signOutImport: 'Importarlo y salir',
  signOutDiscard: 'Salir y borrarlo',
  signOutCancel: 'Cancelar',
  percent: (pct: number) => `${pct} %`,
} as const
