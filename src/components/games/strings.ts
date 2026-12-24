// Los textos de los juegos que van en el HTML: la entrada y la página de cada uno. Los de una
// partida en marcha, que solo bajan al jugar, están en play-strings.ts.
import { FREE_GAMES, ROUND_POINTS, ROUND_SECONDS, ROUNDS, type Game } from '@/lib/games/rules'
import { formatAmount } from '@/lib/guides/display'

/** Unos puntos: 1 000. */
export const points = formatAmount

const name: Record<Game, string> = {
  mapa: 'Adivina el mapa',
  monstruo: 'Adivina el monstruo',
}

const what: Record<Game, string> = {
  mapa: 'Ves una captura del Mundo de los Doce y marcas en el mapamundi dónde es. Cuanto más cerca, más puntos.',
  monstruo: `Un monstruo pixelado se va aclarando durante ${ROUND_SECONDS.monstruo} segundos. Escribe su nombre antes de que se vea del todo.`,
}

export const gameStrings = {
  title: 'Juegos',
  lead: 'Pon a prueba cuánto conoces el Mundo de los Doce. Cada día hay un reto igual para todos; las partidas libres salen al azar.',
  name,
  what,
  rounds: `Son ${ROUNDS} rondas de hasta ${points(ROUND_POINTS)} puntos.`,
  all: 'Todos los juegos',
  daily: 'Jugar el reto de hoy',
  free: 'Partida libre',
  loading: 'Preparando la partida…',
  failed: 'No se pudo empezar la partida. Revisa tu conexión e inténtalo de nuevo.',
  retry: 'Intentar de nuevo',
  dailyDone: { before: 'Reto de hoy: ', after: ' puntos. Mañana hay otro. ' },
  unlimited: 'Partidas libres sin límite, con tu Premium.',
  /** «Te quedan 3 de 5 partidas libres hoy.», con el número destacado. */
  left: (left: number) => ({
    before: left === 1 ? 'Te queda ' : 'Te quedan ',
    after: ` de ${FREE_GAMES} partidas libres hoy.`,
  }),
  none: `Ya jugaste tus ${FREE_GAMES} partidas libres de hoy.`,
  seo: {
    juegos: {
      title: 'Juegos de Dofus',
      description:
        'Dos juegos de Dofus en español: adivina en qué mapa del Mundo de los Doce estás y adivina el monstruo pixelado. Un reto nuevo cada día, sin cuenta.',
    },
    mapa: {
      title: 'Adivina el mapa de Dofus',
      description:
        'Ves una captura de Dofus y marcas en el mapamundi dónde es. Cinco mapas, un reto nuevo cada día y sin cuenta.',
    },
    monstruo: {
      title: 'Adivina el monstruo de Dofus',
      description:
        'Un monstruo de Dofus pixelado se va aclarando: escribe su nombre antes de que se vea del todo. Un reto nuevo cada día y sin cuenta.',
    },
  },
} as const
