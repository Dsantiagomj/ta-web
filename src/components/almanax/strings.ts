// Los textos del Almanax que necesita el navegador. Los del servidor, en page-strings.ts.
// Con punto también en los de cuatro cifras, como el juego.
const number = (value: number) => String(value).replace(/\B(?=(\d{3})+$)/g, '.')

export const almanaxStrings = {
  title: 'Almanax',
  offering: 'Ofrenda de hoy',
  offeringOf: 'Ofrenda',
  amount: (quantity: number, item: string) => `${number(quantity)} × ${item}`,
  // Los kamas del juego son los de un personaje de nivel 200.
  reward: (kamas: number) =>
    `Hasta ${number(kamas)} kamas, una página del calendario y almanichas según tu nivel`,
  kamas: (kamas: number) => `Hasta ${number(kamas)} kamas`,
  where: 'Desde el nivel 20, llévasela a Ontoral Zo al santuario del Almanax:',
  copy: {
    label: (place: string, command: string) => `${place}, copiar ${command}`,
    copied: (command: string) => `Copiado: ${command}`,
    failed: (command: string) => `Escribe ${command} en el chat`,
  },
  clock: {
    paris: 'Cambia a medianoche en París.',
    change: (time: string) => `Cambia a las ${time} en tu hora, `,
    left: (hours: number, minutes: number) =>
      `dentro de ${hours > 0 ? `${hours} h ` : ''}${minutes} min`,
    next: (type: string) => ` Después: ${type}.`,
  },
  missing: {
    title: 'El Almanax de hoy no está disponible ahora mismo.',
    text: 'Vuelve en un rato: lo traemos del juego.',
  },
  next: 'Los próximos días',
  tomorrow: 'Mañana',
  calendar: {
    title: 'Calendario',
    hint: 'Elige un día para ver su bonus y su ofrenda.',
    previous: 'Mes anterior',
    next: 'Mes siguiente',
    weekdays: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
    failed: 'No se pudo cargar este mes.',
    retry: 'Probar de nuevo',
  },
  day: {
    previous: 'Día anterior',
    next: 'Día siguiente',
    close: 'Cerrar',
    failed: 'No se pudo cargar este día.',
    away: (days: number) => (days === 0 ? 'hoy' : days === 1 ? 'mañana' : `en ${days} días`),
  },
} as const
