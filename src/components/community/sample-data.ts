// Lo que enseñan los ejemplos de /tablero y /intercambios sin cuenta: escrito aquí a mano, nunca leído
// de la base. Los personajes son inventados y no tienen nombre, solo su clase; las mazmorras, las
// misiones y los monstruos son del juego, con sus dibujos en public/img/comunidad (los de 128 px que ya
// sirve la web, con el número de su dibujo en DofusDB).
import type { BoardPerson, BoardPost } from '@/components/board/types'
import { soulsOf } from '@/components/trades/souls'

const monster = (gfx: number) => `/img/comunidad/monstruo-${gfx}.webp`

const person = (name: string, head: string, level: number): BoardPerson => ({
  id: head,
  name,
  breed: null,
  level,
  head: `/img/game/cabezas/${head}.webp`,
})
const OCRA = person('Una ocra', 'ocra-mujer', 200)
const YOPUKA = person('Un yopuka', 'yopuka-hombre', 198)
const ANIRIPSA = person('Una aniripsa', 'aniripsa-mujer', 200)
const PANDAWA = person('Un pandawa', 'pandawa-hombre', 172)
const XELOR = person('Una xelor', 'xelor-mujer', 121)
const FECA = person('Un feca', 'feca-hombre', 118)
const SRAM = person('Un sram', 'sram-hombre', 200)
const ZOBAL = person('Una zobal', 'zobal-mujer', 164)

export type SampleMessage = { who: BoardPerson; ago: string; text: string }

/** Una fecha fija: el ejemplo siempre dice lo mismo. */
export const SAMPLE_NOW = Date.UTC(2026, 0, 10, 12)
const DAY = 24 * 60 * 60_000

const post = (
  id: string,
  {
    name,
    level,
    boss,
    days,
    ...rest
  }: Pick<BoardPost, 'author' | 'joined' | 'missing' | 'body' | 'level'> & {
    name: string
    /** El dibujo de su jefe; sin él, es una misión. */
    boss?: number
    /** Lo que le queda. */
    days: number
  },
): BoardPost => ({
  ...rest,
  id,
  level,
  target: {
    kind: boss ? 'dungeon' : 'quest',
    ref: id,
    name,
    level,
    places: [],
    ...(boss && { image: { src: monster(boss), width: 128, height: 128 } }),
  },
  server: 'Draconiros',
  needed: rest.joined.length + rest.missing,
  waiting: [],
  state: 'open',
  createdAt: new Date(SAMPLE_NOW).toISOString(),
  expiresAt: new Date(SAMPLE_NOW + days * DAY).toISOString(),
  mine: false,
  inside: false,
  unread: false,
  replied: false,
  reported: false,
})

export const SAMPLE_POSTS: { post: BoardPost; talk: SampleMessage[] }[] = [
  {
    post: post('nidas', {
      name: 'Rey Nidas',
      level: 200,
      boss: 1106,
      author: OCRA,
      joined: [YOPUKA],
      missing: 2,
      body: 'Vamos con calma, para la misión «Golpe en Anutropía». Puedo cualquier noche.',
      days: 3,
    }),
    talk: [
      { who: ANIRIPSA, ago: 'hace 2 h', text: '¡Me apunto! Llevo cura. ¿Mañana a las nueve?' },
      { who: OCRA, ago: 'hace 1 h', text: 'Perfecto, te sumo al grupo.' },
    ],
  },
  {
    post: post('kodamade', {
      name: 'Kodámade',
      level: 110,
      boss: 2088,
      author: XELOR,
      joined: [],
      missing: 3,
      body: 'Es mi primera vez. Si alguien ya la conoce y la explica, mejor.',
      days: 2,
    }),
    talk: [
      {
        who: FECA,
        ago: 'hace 5 h',
        text: 'La hice ayer. Te acompaño y te cuento cada sala.',
      },
    ],
  },
  {
    post: post('festival', {
      name: 'El festival del farol',
      level: 160,
      author: PANDAWA,
      joined: [ZOBAL],
      missing: 1,
      body: 'Nos falta una persona para el combate final.',
      days: 1,
    }),
    talk: [{ who: SRAM, ago: 'hace 40 min', text: '¿Sirve un sram? Puedo ahora mismo.' }],
  },
]

const soul = (id: number, name: string, place: string, level: number, gfx: number) => ({
  id,
  name,
  place,
  level,
  stage: 0,
  image: monster(gfx),
})

export const SAMPLE_SOULS = soulsOf([
  soul(928, 'Mob Lasponja', 'Castillo de Arena', 20, 513),
  soul(1185, 'Blop Guinda Real', 'Enclave de los Blops', 60, 646),
  soul(1051, 'Gurlo el Terrible', 'Cala del Arca de Otomai', 70, 575),
  soul(2357, 'Tofumantxú el Mítico', 'Cementerio', 40, 58),
  soul(2393, 'Araknekros el Salvaje', 'Alcantarillas de Astrub', 30, 145),
  soul(2401, 'Biblópera el Fantasma', 'Lago de Cania', 28, 169),
  soul(2278, 'Jopetas el Mojado', 'Fuegodala', 140, 659),
  soul(2477, 'Tsumani el Inundador', 'Monte de las Tumbas', 170, 687),
  soul(2271, 'Peketchup el Hamburguesero', 'Lagos encantados', 88, 436),
])

/** Lo que recibe y lo que da quien mira, por el número de cada alma. */
export type SampleTrade = { who: BoardPerson; gets: number[]; gives: number[]; talk: SampleMessage }

export const SAMPLE_TRADES: SampleTrade[] = [
  {
    who: SRAM,
    gets: [2477, 2278],
    gives: [1051, 2401],
    talk: {
      who: SRAM,
      ago: 'hace 3 h',
      text: 'Me sirven las dos. ¿Quedamos en el zaap de Astrub?',
    },
  },
  {
    who: ANIRIPSA,
    gets: [2357, 1185],
    gives: [2271],
    talk: {
      who: ANIRIPSA,
      ago: 'hace 1 h',
      text: 'Te doy las dos por esa: la busco desde hace días.',
    },
  },
  {
    who: FECA,
    gets: [928],
    gives: [2393],
    talk: { who: FECA, ago: 'hace 20 min', text: 'Una por una, ¿te va?' },
  },
]
