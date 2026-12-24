// Los textos de los juegos que van en el HTML: la entrada y la página de cada uno. Los de una
// partida en marcha, que solo bajan al jugar, están en play-strings.ts.
import { ROUND_POINTS, ROUND_SECONDS, ROUNDS, type Game } from '@/lib/games/rules'
import { formatAmount } from '@/lib/guides/display'

/** Unos puntos: 1 000. */
export const points = formatAmount

/** El mes de la clasificación, `2026-12`, como se dice: diciembre. */
export const monthText = (month: string) =>
  new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  )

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
  lead: 'Pon a prueba cuánto conoces el Mundo de los Doce. El reto del día es igual para todos, se juega con cuenta y suma en la clasificación del mes. Las partidas libres salen al azar: juega las que quieras, sin cuenta.',
  name,
  what,
  rounds: `Son ${ROUNDS} rondas de hasta ${points(ROUND_POINTS)} puntos.`,
  all: 'Todos los juegos',
  daily: 'Jugar el reto de hoy',
  dailyOn: 'Seguir con el reto de hoy',
  free: 'Partida libre',
  loading: 'Preparando la partida…',
  failed: 'No se pudo empezar la partida. Revisa tu conexión e inténtalo de nuevo.',
  retry: 'Intentar de nuevo',
  dailyDone: { before: 'Reto de hoy: ', after: ' puntos. Mañana hay otro.' },
  ranking: {
    title: 'Clasificación del mes',
    lead: 'Cada reto del día suma sus puntos. El primer día de cada mes todos empiezan de cero.',
    loading: 'Cargando la clasificación…',
    failed: 'No se pudo cargar la clasificación.',
    empty: (month: string) =>
      `Nadie ha sumado puntos todavía en ${month}. El primer puesto está libre.`,
    place: (place: number) => `${place}.º`,
    you: '(tú)',
    detail: (server: string | null, days: number) =>
      [server, `${days} ${days === 1 ? 'reto' : 'retos'}`].filter(Boolean).join(' · '),
    points: 'puntos',
  },
  join: {
    account: {
      before: 'Para salir aquí, ',
      link: 'entra o crea tu cuenta',
      after: ' y juega el reto del día.',
    },
    character: {
      before: 'Para salir en la clasificación, ',
      link: 'crea tu personaje',
      after: '. Los puntos que ya tienes cuentan.',
    },
  },
  seo: {
    juegos: {
      title: 'Juegos de Dofus',
      description:
        'Dos juegos de Dofus en español: adivina en qué mapa del Mundo de los Doce estás y adivina el monstruo pixelado. Un reto nuevo cada día y una clasificación cada mes.',
    },
    mapa: {
      title: 'Adivina el mapa de Dofus',
      description:
        'Ves una captura de Dofus y marcas en el mapamundi dónde es. Juega sin cuenta las partidas que quieras, o el reto de cada día.',
    },
    monstruo: {
      title: 'Adivina el monstruo de Dofus',
      description:
        'Un monstruo de Dofus pixelado se va aclarando: escribe su nombre antes de que se vea del todo. Juega sin cuenta las partidas que quieras, o el reto de cada día.',
    },
  },
} as const
