import { foldName } from '@/lib/games/names'

const LEAST_LETTERS = 2
const MOST_NAMES = 5

/** Los nombres que casan con lo escrito, sin los ya fallados: antes los que empiezan así. */
export function suggest(names: readonly string[], typed: string, missed: readonly string[]) {
  const query = foldName(typed)
  if (query.length < LEAST_LETTERS) return []
  return names
    .map((name) => ({ name, at: foldName(name).indexOf(query) }))
    .filter(({ name, at }) => at >= 0 && !missed.includes(name))
    .sort((a, b) => Number(a.at > 0) - Number(b.at > 0) || a.name.length - b.name.length)
    .slice(0, MOST_NAMES)
    .map(({ name }) => name)
}
