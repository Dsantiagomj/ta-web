import news from './news.json'

// Lo que cambió en la web, contado para quien la lee (DESIGN.md, News page). Se escribe en
// news.json: `next` es la propuesta del próximo release y no se enseña nunca; `pnpm changelog
// <versión>` la pasa a `days` cuando el dueño la aprobó, y así sale con el release que la lleva.

export interface NewsImage {
  /** public/img/novedades/<name>-dark.webp y <name>-light.webp, del mismo tamaño. */
  name: string
  alt: string
  width: number
  height: number
}

/** El sitio del juego de una novedad: el que ya presenta esa parte de la web (news/places.ts). */
export type NewsPlace =
  | 'account'
  | 'achievements'
  | 'almanax'
  | 'board'
  | 'checklists'
  | 'games'
  | 'gift'
  | 'guides'
  | 'import'
  | 'ocre'
  | 'overlay'
  | 'planner'

export interface NewsItem {
  /** El dibujo del juego, desde public/img/. Al menos 48 px: nunca se amplía. */
  icon: string
  place: NewsPlace
  title: string
  text: string
  href: string
  link: string
  premium?: boolean
  image?: NewsImage
}

export type NewsSmall = { text: string; premium?: boolean }

export interface NewsDay {
  /** AAAA-MM-DD, el día en que salió. */
  date: string
  versions: string[]
  items: NewsItem[]
  small: NewsSmall[]
}

/** La propuesta del próximo release: solo sale si el dueño la aprobó. */
export interface NewsDraft {
  approved: boolean
  items: NewsItem[]
  small: NewsSmall[]
}

export interface News {
  next: NewsDraft | { nothing: string } | null
  /** Las versiones sin nada que contar y por qué. */
  quiet: { version: string; reason: string }[]
  days: NewsDay[]
}

export const isDraft = (next: NonNullable<News['next']>): next is NewsDraft => 'items' in next

/** Los días publicados, del más nuevo al más viejo. Nunca la propuesta. */
export const newsDays = (): NewsDay[] => (news as News).days

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es', { timeZone: 'UTC', ...options })
const DAY = format({ day: 'numeric', month: 'long' })
const MONTH = format({ month: 'long' })

const utc = (date: string) => new Date(`${date}T00:00:00Z`)

/** «2 de enero», de AAAA-MM-DD. */
export const dayLabel = (date: string) => DAY.format(utc(date))
export const yearOf = (date: string) => utc(date).getUTCFullYear()

export interface NewsMonth {
  id: string
  /** «enero» */
  name: string
  year: number
  days: (NewsDay & { label: string })[]
}

export function newsMonths(days: readonly NewsDay[]): NewsMonth[] {
  const months: NewsMonth[] = []
  for (const day of days) {
    const { date } = day
    const id = date.slice(0, 7)
    if (months.at(-1)?.id !== id)
      months.push({ id, name: MONTH.format(utc(date)), year: yearOf(date), days: [] })
    months.at(-1)?.days.push({ ...day, label: dayLabel(date) })
  }
  return months
}

export type DatedNews = NewsItem & { date: string; label: string }

/** Las últimas, de sitios distintos: un día dedicado a una sola cosa no las llena todas. */
export function latestNews(days: readonly NewsDay[], count: number): DatedNews[] {
  const seen = new Set<NewsPlace>()
  return days
    .flatMap(({ date, items }) => items.map((item) => ({ ...item, date, label: dayLabel(date) })))
    .filter(({ place }) => !seen.has(place) && seen.add(place))
    .slice(0, count)
}
