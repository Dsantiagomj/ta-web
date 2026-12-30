// Los textos de «Progreso de [personaje]» (PREM-1; DESIGN.md, Character switcher). Van con
// character-chip.ts, que baja solo con dos o más personajes, y no con los de la checklist
// (progress-strings.ts), que bajan en cada visita.
export const characterStrings = {
  label: 'Progreso de',
  pick: 'Cambiar de personaje',
  /** El candado junto al personaje activo sin Premium: su nombre accesible y su tooltip. */
  locked: (name: string) => `Sin Premium puedes ver el progreso de ${name}, pero no marcar nada.`,
  /** El candado de un personaje de la lista. */
  lockedRow: 'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
}
