// Los textos de los juegos que solo pinta el servidor: la presentación y los metadatos. Ningún
// componente de cliente los importa, para que no pesen en el JavaScript de la página.
import { ROUND_POINTS, ROUND_SECONDS, ROUNDS, type Game } from '@/lib/games/rules'

import { points } from './strings'

const what: Record<Game, string> = {
  mapa: 'Ves una captura del Mundo de los Doce y marcas en el mapamundi dónde es. Cuanto más cerca, más puntos.',
  monstruo: `Un monstruo pixelado se va aclarando durante ${ROUND_SECONDS.monstruo} segundos. Escribe su nombre antes de que se vea del todo.`,
}

export const gamePageStrings = {
  title: 'Juegos',
  lead: 'Pon a prueba cuánto conoces el Mundo de los Doce. El reto del día es igual para todos, se juega con cuenta y suma en la clasificación del mes. Las partidas libres salen al azar: juega las que quieras, sin cuenta.',
  what,
  rounds: `Son ${ROUNDS} rondas de hasta ${points(ROUND_POINTS)} puntos.`,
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
