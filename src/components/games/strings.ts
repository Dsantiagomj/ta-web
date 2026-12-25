// Los textos de los juegos que usa el navegador al abrir la página. Los que solo pinta el servidor
// están en page-strings.ts, y los de una partida en marcha, que bajan al jugar, en play-strings.ts.
import type { Game } from '@/lib/games/rules'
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

export const gameStrings = {
  name,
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
} as const
