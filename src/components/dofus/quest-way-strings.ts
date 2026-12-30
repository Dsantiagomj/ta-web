// Los textos de una misión dentro del camino de un Dofus. Aparte: los usan el script de la página y la isla.
export const questWayStrings = {
  index: 'Guías de Dofus',
  start: 'El comienzo',
  end: 'El final del camino',
  /** El nombre de la barra: «El camino del Dofus Ocre». */
  bar: 'El camino del ',
  begins: (dofus: string) => `Empieza el camino del ${dofus}`,
  goesOn: (dofus: string) => `Sigue el camino del ${dofus}`,
  atTheEnd: 'Al final del camino',
  yours: (dofus: string) => `Tu ${dofus}`,
  last: 'Era la última misión.',
  newStop: (stop: string) => `Empieza «${stop}».`,
  go: 'Seguir con la misión',
  goPath: 'Ver el camino',
  goEnd: 'Ver el final',
} as const
