// Los textos de los logros completos de un personaje en /metalogros. Van en el JavaScript que
// solo se baja con Premium (metalogros-progress.ts), así que este módulo no importa nada.

export const achievementProgressStrings = {
  /** «54 de 173 logros de misiones»: el número va en negrita, así que llega partido. */
  count: (done: number, total: number, all: boolean): [string, string] => [
    String(done),
    ` de ${total} ${all ? 'logros' : 'logros de misiones'}`,
  ],
  percent: (value: number) => `${value} %`,
  /** En la ficha y en la fila se ve «3 de 7»; lo demás lo dice el lector de pantalla. */
  of: (done: number, total: number) => `${done} de ${total}`,
  tileRest: ' logros completos',
  rowRest: ' misiones hechas',
  complete: 'Completo',
  /** Por qué no cuentan los logros del metalogro que no cuentan. */
  others:
    'Los demás no cuentan: piden algo más que misiones, como un nivel, un objeto u otro logro.',
  othersOrPreparing: 'Los demás no cuentan: piden algo más que misiones o están en preparación.',
  preparing: 'Los que están en preparación no cuentan todavía.',
  none: 'Aquí no se pueden contar: piden algo más que misiones, como un nivel o un objeto.',
  noneOrPreparing: 'Aquí no se pueden contar: piden algo más que misiones o están en preparación.',
} as const
