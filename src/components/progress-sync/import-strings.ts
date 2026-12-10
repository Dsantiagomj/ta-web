// Los textos del diálogo de importar (DESIGN.md, First sign-in import dialog).
export const importStrings = {
  title: 'Traer tu progreso de este navegador',
  lead: 'Esto es lo que encontramos guardado aquí. Elige qué llevar a tu cuenta.',
  rows: 'Lo que encontramos',
  all: 'Lo que hay en este navegador',
  other: 'Otras marcas de este navegador',
  legacy: 'También hay progreso de las checklists antiguas. Se trae al abrir su checklist.',
  saveTo: (name: string) => `Se guarda en tu personaje «${name}».`,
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
  session: 'Tu sesión ya no vale. Entra otra vez; tu progreso sigue en este navegador.',
  retry: 'Intentarlo otra vez',
  declined: 'Empiezas desde cero. Lo de este navegador no se ha tocado.',
  percent: (pct: number) => `${pct} %`,
} as const
