// Los textos del reinicio que pone la isla (reset-ui.ts); los del diálogo, en page-strings.ts.
export const resetStrings = {
  count: (count: number) => `(${count})`,
  /** Con varios personajes: el progreso es de uno, y los demás no se tocan. */
  onlyOf: (name: string) => `Se borra solo el de ${name}; tus otros personajes no se tocan.`,
  done: 'Progreso reiniciado.',
  /** Lo hecho en otra checklist o desde una guía sigue hecho: sin decirlo parece que no funcionó. */
  doneExcept: (left: number) =>
    left === 1
      ? 'Progreso reiniciado. 1 misión sigue hecha porque la terminaste fuera de esta checklist.'
      : `Progreso reiniciado. ${left} misiones siguen hechas porque las terminaste fuera de esta checklist.`,
  allDone: 'Se borró todo tu progreso.',
  /** Con sesión, antes de borrar se lee la cuenta: lo de otros aparatos también se borra. */
  erasing: 'Borrando tu progreso…',
  unreachable:
    'No se borró nada: no pudimos leer tu cuenta. Revisa tu conexión, o entra otra vez, e inténtalo de nuevo.',
  switched: 'No se borró nada: cambiaste de personaje mientras elegías.',
}
