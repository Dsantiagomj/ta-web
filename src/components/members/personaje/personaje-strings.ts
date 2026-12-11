// Textos de /cuenta/personaje.
export const personajeStrings = {
  title: 'Tu personaje',
  lead: 'Es el que guarda tu progreso en las checklists.',
  later: 'Más personajes llegarán más adelante.',
  nameLabel: 'Nombre del personaje',
  nameHint: 'Hasta 40 caracteres.',
  rename: 'Cambiar nombre',
  save: 'Guardar',
  saving: 'Guardando…',
  cancel: 'Cancelar',
  saved: 'Nombre guardado.',
  createTitle: 'Ponle nombre a tu personaje',
  create: 'Crear personaje',
  errors: {
    invalid_name: 'El nombre debe tener entre 1 y 40 caracteres, sin saltos de línea.',
    unauthorized: 'Tu sesión terminó. Entra otra vez para guardar.',
    rate_limited: 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.',
    profile_limit: 'Ya tienes un personaje.',
    generic: 'No pudimos guardar el nombre. Inténtalo otra vez.',
  },
} as const
