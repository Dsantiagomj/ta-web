// Los textos del Almanax que el navegador necesita al cargar. Los que llegan después, en
// later-strings.ts; los del servidor, en page-strings.ts.
// Con punto también en los de cuatro cifras, como el juego.
export const number = (value: number) => String(value).replace(/\B(?=(\d{3})+$)/g, '.')

/** Adónde llevan los accesos al buscador de bonus. */
export const FINDER_ID = 'buscar-bonus'

export const almanaxStrings = {
  title: 'Almanax',
  offering: 'Ofrenda de hoy',
  amount: (quantity: number, item: string) => `${number(quantity)} × ${item}`,
  copy: 'Copiar',
  // Los kamas del juego son los de un personaje de nivel 200.
  reward: (kamas: number) =>
    `Hasta ${number(kamas)} kamas, una página del calendario y almanichas según tu nivel`,
  clock: {
    paris: 'Cambia a medianoche en París.',
    change: (time: string) => `Cambia a las ${time} en tu hora, `,
    left: (hours: number, minutes: number) =>
      `dentro de ${hours > 0 ? `${hours} h ` : ''}${minutes} min`,
    next: (type: string) => ` Después: ${type}.`,
  },
  next: 'Los próximos días',
  tomorrow: 'Mañana',
  /** Delante de la búsqueda de ejemplo. */
  example: 'Por ejemplo, si buscas',
  away: (days: number) => (days === 0 ? 'hoy' : days === 1 ? 'mañana' : `en ${days} días`),
} as const
