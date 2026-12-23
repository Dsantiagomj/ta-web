// La parte sin git de las novedades de los lectores (src/lib/news/news.json): cómo la
// propuesta aprobada pasa a la versión que la lleva (`pnpm changelog <versión>`) y qué avisa
// `pnpm review:release`.
import type { News, NewsDay } from '../src/lib/news/news.ts'

const merge = (newer: NewsDay, older: NewsDay): NewsDay => ({
  date: newer.date,
  versions: [...new Set([...newer.versions, ...older.versions])],
  items: [...newer.items, ...older.items],
  small: [...newer.small, ...older.small],
})

/** Pone un día en su sitio, junto a lo que ya había en esa fecha. */
function place(days: readonly NewsDay[], day: NewsDay): NewsDay[] {
  const same = days.find(({ date }) => date === day.date)
  return [...days.filter((other) => other !== same), same ? merge(day, same) : day].sort((a, b) =>
    b.date.localeCompare(a.date),
  )
}

/**
 * Lo aprobado de `next` pasa al día de la versión. Una propuesta sin aprobar se queda donde
 * está, y «nada que contar» se apunta en `quiet`. Repetirlo no cambia nada; si la versión se
 * preparó otro día, su entrada cambia de fecha.
 */
export function cutNews(news: News, version: string, date: string): News {
  let { next, quiet, days } = news
  const told = days.find(({ versions }) => versions.includes(version))
  // Un día compartido con otra versión no se mueve: esa ya salió en su fecha.
  if (told && told.date !== date && told.versions.length === 1) {
    days = place(
      days.filter((day) => day !== told),
      { ...told, date },
    )
  }
  if (next && 'nothing' in next) {
    if (!told) {
      quiet = [
        { version, reason: next.nothing },
        ...quiet.filter((entry) => entry.version !== version),
      ]
    }
    next = null
  } else if (next?.approved) {
    const day = days.find(({ versions }) => versions.includes(version))
    const { items, small } = next
    days = place(days, { date: day?.date ?? date, versions: [version], items, small })
    quiet = quiet.filter((entry) => entry.version !== version)
    next = null
  }
  return { next, quiet, days }
}

/** Lo que falta en las novedades antes de lanzar una versión (undefined: aún sin nombre). */
export function newsWarnings({ next, quiet, days }: News, version: string | undefined): string[] {
  const name = version ?? 'la próxima versión'
  const cut = `pnpm changelog ${version?.slice(1) ?? '<versión>'}`
  if (next && 'items' in next && !next.approved) {
    return [
      `Las novedades de src/lib/news/news.json están sin aprobar y no saldrían en ${name}: cuando el dueño apruebe sus textos, pon "approved": true y repite ${cut}.`,
    ]
  }
  if (next) return [`Las novedades de src/lib/news/news.json no pasaron a ${name}: ${cut}.`]
  const told =
    days.some(({ versions }) => versions.some((v) => v === version)) ||
    quiet.some((entry) => entry.version === version)
  if (told) return []
  return [
    `Falta contar ${name} en src/lib/news/news.json: escribe "next" o, si no hay nada que contar a los lectores, "next": { "nothing": "<motivo>" }, y corre ${cut}.`,
  ]
}
