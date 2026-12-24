// Los textos de una partida en marcha: las rondas, el resultado y el reto ya jugado.
import { ROUND_POINTS, ROUNDS, type Cell, type Game } from '@/lib/games/rules'

import { gameStrings, points } from './strings'

const MOST = ROUNDS * ROUND_POINTS

const cell = ({ x, y }: Cell) => `[${x},${y}]`
const worth = (value: number) => `${points(value)} ${value === 1 ? 'punto' : 'puntos'}`

const far = (distance: number | null) => {
  if (distance === null) return 'Se acabó el tiempo'
  if (distance === 0) return 'En el mapa exacto'
  return `A ${distance} ${distance === 1 ? 'mapa' : 'mapas'}`
}

const within = (seconds: number) => {
  const shown = Math.max(1, Math.round(seconds))
  return `En ${shown} ${shown === 1 ? 'segundo' : 'segundos'}`
}

export const playStrings = {
  round: { mapa: 'Mapa', monstruo: 'Monstruo' } satisfies Record<Game, string>,
  of: (at: number) => `${at + 1} de ${ROUNDS}`,
  time: 'Tiempo',
  score: 'Puntos',
  next: 'Siguiente',
  result: 'Ver el resultado',
  noNext: 'No se pudo cargar la siguiente ronda. Revisa tu conexión e inténtalo de nuevo.',
  send: 'Confirmar',
  unsent: 'No se pudo enviar tu respuesta. Revisa tu conexión.',
  retry: 'Enviar de nuevo',
  noImage: 'No se pudo cargar la imagen.',
  reload: 'Cargarla de nuevo',

  shot: 'Captura del mapa que hay que encontrar',
  world:
    'Mapamundi. Pulsa donde creas que es. Con el teclado: flechas para mover la marca, Mayúsculas para ir más rápido, Intro para confirmar.',
  zoomIn: 'Acercar',
  zoomOut: 'Alejar',
  pinHere: 'Pulsa en el mapamundi para poner tu marca.',
  pinAt: (at: Cell) => `Tu marca está en ${cell(at)}.`,
  cell,
  far,
  mapScore: (distance: number | null, value: number) => `${far(distance)}. ${worth(value)}`,
  /** Una zona que se llama como su región se nombra una vez. */
  mapWas: (subArea: string, area: string) =>
    `Era ${subArea === area ? subArea : `${subArea}, ${area}`}.`,
  mapRow: (distance: number | null, at: Cell) => `${far(distance)} · ${cell(at)}`,

  monster: 'Monstruo pixelado',
  ask: 'Nombre del monstruo',
  placeholder: 'Escribe su nombre',
  names: 'Nombres que casan',
  missed: (names: readonly string[]) => `No es ${names.join(', ni ')}.`,
  monsterScore: (name: string, value: number) => `${name}. ${worth(value)}`,
  monsterWas: (guessed: boolean, boss: boolean, subArea: string) =>
    `${guessed ? '' : 'Se acabó el tiempo. '}${boss ? 'Jefe. ' : ''}Vive en ${subArea}.`,
  monsterRow: (guessed: boolean, seconds: number, misses: number) =>
    guessed
      ? `${within(seconds)}${misses > 0 ? `, con ${misses} ${misses === 1 ? 'fallo' : 'fallos'}` : ''}`
      : 'Sin acertar',

  dailyEnd: (day: string) => `Reto del ${day}`,
  freeEnd: 'Fin de la partida',
  outOf: `de ${points(MOST)} puntos`,
  best: '. Es tu mejor partida.',
  bestWas: (value: number) => `. Tu mejor partida: ${points(value)}.`,
  copy: 'Copiar resultado',
  copied: 'Resultado copiado',
  notCopied: 'No se pudo copiar el resultado',
  again: 'Otra partida',
  resumed: 'Aquí solo salen las rondas desde que retomaste el reto. ',
  tomorrow: 'Mañana hay otro reto.',
  standing: {
    before: 'Vas ',
    after: (month: string) => ` en la clasificación de ${month}.`,
    link: 'Ver la clasificación',
  },
  /** Lo que se pega en Discord. */
  share: (game: Game, day: string | null, total: number, rounds: readonly number[]) =>
    [
      `Torrente Arcano · ${gameStrings.name[game]}${day ? ` · Reto del ${day}` : ''}`,
      `${points(total)} de ${points(MOST)}${rounds.length === ROUNDS ? ` (${rounds.map(points).join(' · ')})` : ''}`,
      `torrentearcano.com/juegos/${game}`,
    ].join('\n'),

  noDaily: {
    played: {
      title: 'Ya jugaste el reto de hoy',
      text: 'Mañana hay otro, igual para todos.',
    },
    signin: {
      title: 'Entra para jugar el reto de hoy',
      text: 'El reto se juega una vez al día y suma en la clasificación del mes, donde sales con tu personaje. La partida libre no pide cuenta.',
    },
  },
  signUp: 'Crear cuenta',
  signIn: 'Entrar',
} as const
