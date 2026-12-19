// «Antes de empezar» (PREM-10 S7): las mazmorras que piden los Dofus elegidos en «Necesitarás»
// y que ninguna misión de la ruta (las de todos los Dofus elegidos) manda a hacer. Sin DOM, para
// probarlo sin navegador.

import type { BeforeDungeon, PlannerData } from '../types'

/** Los IDs de las mazmorras que piden las misiones de unas filas y, de ahí, sus prerrequisitos
 * (hechas o no), sin repetir ni caer en ciclos. */
function askedByQuests(data: PlannerData, rows: number[][]): Set<number> {
  const asked = new Set<number>()
  const seen = new Set<number>()
  const queue = rows.flat()
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue
    seen.add(id)
    const quest = data.quests[String(id)]
    if (!quest) continue
    for (const dungeon of quest.dungeons) asked.add(dungeon)
    queue.push(...quest.prereqs)
  }
  return asked
}

/**
 * Las entradas de «Antes de empezar» de los Dofus elegidos: cada mazmorra de «Necesitarás» entra
 * solo si ninguna de sus opciones la pide una misión de alguno de los Dofus elegidos: esa se hace
 * con la misión (en su parada o en «Mazmorras juntas»), una sola vez. La misma entrada de varios
 * Dofus es una (con todos en `dofus`, en el orden de elección). Por nivel ascendente (el más
 * bajo de sus opciones), sin nivel al final y por nombre si empatan.
 */
export function beforeDungeons(data: PlannerData, picks: string[]): BeforeDungeon[] {
  const byKey = new Map<string, BeforeDungeon>()
  const picked = picks.flatMap((slug) => data.dofus.find((item) => item.slug === slug) ?? [])
  const asked = askedByQuests(
    data,
    picked.flatMap((dofus) => dofus.rows),
  )
  for (const dofus of picked) {
    const { slug } = dofus
    if (dofus.dungeons.length === 0) continue
    for (const entry of dofus.dungeons) {
      if (entry.options.length === 0) continue
      if (entry.options.some((option) => asked.has(option.dungeon))) continue
      const key = entry.options
        .map((option) => option.dungeon)
        .sort((a, b) => a - b)
        .join('-')
      const known = byKey.get(key)
      if (known) {
        if (!known.dofus.includes(slug)) known.dofus.push(slug)
        continue
      }
      const levels = entry.options.flatMap(
        (option) => data.dungeons[String(option.dungeon)]?.level ?? [],
      )
      byKey.set(key, {
        key,
        options: entry.options,
        dofus: [slug],
        level: levels.length ? Math.min(...levels) : null,
      })
    }
  }
  const name = (entry: BeforeDungeon) =>
    data.dungeons[String(entry.options[0]!.dungeon)]?.name ?? ''
  return [...byKey.values()].sort((a, b) => {
    if (a.level !== b.level) {
      if (a.level === null) return 1
      if (b.level === null) return -1
      return a.level - b.level
    }
    return name(a).localeCompare(name(b), 'es')
  })
}

/** Las que faltan y las ya hechas (por clave), cada grupo en el orden de entrada. */
export function splitBefore(entries: BeforeDungeon[], doneKeys: string[]) {
  const done = new Set(doneKeys)
  return {
    pending: entries.filter((entry) => !done.has(entry.key)),
    done: entries.filter((entry) => done.has(entry.key)),
  }
}
