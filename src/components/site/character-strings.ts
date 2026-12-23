// «Personaje activo» del menú de la cuenta y lo que dice al cambiar (PREM-1; DESIGN.md, Character
// switcher). Aparte de account-strings.ts: ese lo carga AccountSlot en todas las páginas, y esto
// solo hace falta en el menú, que se baja con sesión.
export const characterStrings = {
  title: 'Personaje activo',
  change: 'Cambiar',
  back: 'Volver al menú',
  locked: 'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
  switched: (name: string) => `Ahora ves el progreso de ${name}.`,
  leftOut:
    'Hay progreso sin importar en este navegador. Cierra sesión para decidir si quieres importarlo o descartarlo antes de cambiar de personaje.',
  unsaved:
    'No pudimos guardar el progreso de este personaje. Revisa tu conexión e inténtalo otra vez.',
  failed: 'No pudimos cambiar de personaje. Inténtalo otra vez.',
  busy: 'Termina de importar tu progreso antes de cambiar de personaje.',
} as const
