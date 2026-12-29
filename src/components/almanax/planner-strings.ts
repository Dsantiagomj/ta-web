import type { PlanMode, PlanRange } from '@/lib/almanax/plan'

// Los textos de la lista de ofrendas, que llegan con ella.
const RANGES: Record<PlanRange, string> = { today: 'Hoy', week: '7 días', month: '30 días' }
const MODES: Record<PlanMode, string> = {
  one: 'Un personaje',
  server: 'Un servidor',
  free: 'Otra cantidad',
}
const days = (count: number) => (count === 1 ? 'Un día' : `${count} días`)

export const plannerStrings = {
  title: 'Tus ofrendas',
  hint: 'Elige los días y sumamos lo que piden.',
  days: 'Días',
  ranges: RANGES,
  amount: 'Ofrendas de cada día',
  modes: MODES,
  server: 'Servidor',
  team: (name: string, characters: number) =>
    `${name}, ${characters === 1 ? 'un personaje' : `${characters} personajes`}`,
  noServer: 'Ninguno de tus personajes tiene servidor. Ponlo en ',
  characters: 'Personajes',
  signedOut: 'Para contar tus personajes, ',
  signIn: 'entra con tu cuenta',
  count: 'Cuántas ofrendas haces cada día',
  less: 'Una ofrenda menos',
  more: 'Una ofrenda más',
  summary: (dates: number, times: number) =>
    `${days(dates)}, ${times === 1 ? 'una ofrenda' : `${times} ofrendas`}${dates === 1 ? '' : ' cada día'}`,
  clear: 'Quitar todos',
  today: 'Hoy',
  when: (first: string, more: number) =>
    more === 0 ? first : `${first} y ${more === 1 ? 'otro día' : `${more} días más`}`,
  total: (total: string) => `× ${total}`,
  empty: 'Marca días en el calendario para sumar lo que piden.',
  week: 'Los próximos 7 días',
  loading: 'Cargando los días…',
  failed: 'Faltan días por cargar.',
  add: 'Añadir a mi lista',
  remove: 'Quitar de mi lista',
  window: 'Almanax',
  openLabel: 'Abrir la lista de ofrendas en una ventana pequeña encima del juego',
} as const
