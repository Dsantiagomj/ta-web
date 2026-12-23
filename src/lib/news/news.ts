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

export interface NewsItem {
  /** El dibujo del juego, desde public/img/. Al menos 48 px: nunca se amplía. */
  icon: string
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

export interface NewsMonth {
  id: string
  title: string
  days: (NewsDay & { label: string })[]
}

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es', { timeZone: 'UTC', ...options })
const DAY = format({ day: 'numeric', month: 'long' })
const MONTH = format({ month: 'long', year: 'numeric' })

export function newsMonths(days: readonly NewsDay[]): NewsMonth[] {
  const months: NewsMonth[] = []
  for (const day of days) {
    const date = new Date(`${day.date}T00:00:00Z`)
    const id = day.date.slice(0, 7)
    if (months.at(-1)?.id !== id) {
      const title = MONTH.format(date)
      months.push({ id, title: title.charAt(0).toUpperCase() + title.slice(1), days: [] })
    }
    months.at(-1)?.days.push({ ...day, label: DAY.format(date) })
  }
  return months
}
