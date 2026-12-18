import type { PlannerData, PlannerQuest, Route, RouteQuest, RouteRun, RouteStop } from './types'

/**
 * Planificador de Dofus (PREM-10): la ruta de lo que le falta al personaje activo.
 * Puro y determinista: sin I/O, fecha ni azar; los empates se rompen por nivel y luego por ID.
 */

type Block = { quests: number[]; runs: RouteRun[] }

/** Algo que se coloca de una vez en la ruta: una misión suelta o un bloque de mazmorras. */
type Unit = {
  key: string
  quests: number[]
  block: Block | null
  level: number
  id: number
  /** Zona de la misión suelta; null en un bloque o sin lugar fijo. */
  zone: string | null
  /** Claves de las unidades que deben ir antes. */
  deps: string[]
}

type Needed = {
  ids: number[]
  askedBy: Map<number, string[]>
}

const byLevelThenId = (quest: (id: number) => PlannerQuest) => (a: number, b: number) =>
  quest(a).level - quest(b).level || a - b

/** Las misiones por hacer: la primera de cada fila pendiente y sus requisitos pendientes. */
function collectNeeded(
  data: PlannerData,
  picked: string[],
  isDone: (id: number) => boolean,
): Needed {
  const askedBy = new Map<number, string[]>()
  const wanted: number[] = []
  for (const slug of new Set(picked)) {
    const dofus = data.dofus.find((d) => d.slug === slug)
    if (!dofus) continue
    for (const row of dofus.rows) {
      // Una fila de alternativas está hecha con cualquiera y planea la primera.
      if (row.length === 0 || row.some(isDone)) continue
      const first = row[0]
      const who = askedBy.get(first) ?? []
      if (!who.includes(slug)) who.push(slug)
      askedBy.set(first, who)
      if (!wanted.includes(first)) wanted.push(first)
    }
  }
  const needed = new Set<number>()
  const stack = [...wanted]
  while (stack.length > 0) {
    const id = stack.pop() as number
    const quest = data.quests[String(id)]
    if (needed.has(id) || isDone(id) || !quest) continue
    needed.add(id)
    stack.push(...quest.prereqs)
  }
  // Solo cuentan las que existen; las que nadie pide directamente son requisitos.
  for (const id of [...askedBy.keys()]) if (!needed.has(id)) askedBy.delete(id)
  return { ids: [...needed].sort((a, b) => a - b), askedBy }
}

/** `free(a, b)`: ninguna es prerrequisito (transitivo) de la otra. */
function makeFree(needed: Set<number>, quest: (id: number) => PlannerQuest) {
  const cache = new Map<number, Set<number>>()
  const ancestors = (id: number): Set<number> => {
    const hit = cache.get(id)
    if (hit) return hit
    const out = new Set<number>()
    const stack = [id]
    while (stack.length > 0) {
      for (const p of quest(stack.pop() as number).prereqs) {
        if (!needed.has(p) || out.has(p)) continue
        out.add(p)
        stack.push(p)
      }
    }
    cache.set(id, out)
    return out
  }
  return (a: number, b: number) => !ancestors(a).has(b) && !ancestors(b).has(a)
}

/** Por mazmorra, las misiones que la piden y pueden estar activas a la vez. */
function buildRuns(
  ids: number[],
  quest: (id: number) => PlannerQuest,
  free: (a: number, b: number) => boolean,
): RouteRun[] {
  const byDungeon = new Map<number, number[]>()
  for (const id of ids) {
    for (const d of new Set(quest(id).dungeons)) byDungeon.set(d, [...(byDungeon.get(d) ?? []), id])
  }
  const runs: RouteRun[] = []
  for (const dungeon of [...byDungeon.keys()].sort((a, b) => a - b)) {
    const groups: number[][] = []
    for (const q of (byDungeon.get(dungeon) as number[]).sort(byLevelThenId(quest))) {
      const group = groups.find((g) => g.every((x) => free(x, q)))
      if (group) group.push(q)
      else groups.push([q])
    }
    for (const g of groups) if (g.length > 1) runs.push({ dungeon, quests: g })
  }
  return runs
}

/** Las pasadas que comparten una misión se juntan mientras todas sus misiones sigan libres. */
function buildBlocks(runs: RouteRun[], free: (a: number, b: number) => boolean): Block[] {
  const blocks: Block[] = []
  const sorted = [...runs].sort(
    (a, b) => b.quests.length - a.quests.length || a.dungeon - b.dungeon,
  )
  for (const run of sorted) {
    const touching = blocks.filter((b) => run.quests.some((q) => b.quests.includes(q)))
    const into = touching[0]
    // Una misión no puede estar en dos bloques: las de otros bloques salen de esta pasada.
    const claimed = new Set(touching.slice(1).flatMap((b) => b.quests))
    let quests = run.quests.filter((q) => !claimed.has(q))
    if (into) {
      const all = [...into.quests, ...quests.filter((q) => !into.quests.includes(q))]
      const ok = all.every((a) => all.every((b) => a === b || free(a, b)))
      if (ok && quests.length > 1) {
        into.quests = all
        into.runs.push({ dungeon: run.dungeon, quests })
        continue
      }
      quests = quests.filter((q) => !into.quests.includes(q))
    }
    if (quests.length > 1)
      blocks.push({ quests: [...quests], runs: [{ dungeon: run.dungeon, quests }] })
  }
  return blocks
}

/** Cuántas misiones de la zona se encadenan sin salir de ella. */
function reach(zone: string, left: Unit[], placed: Set<string>): number {
  const got = new Set<string>()
  let grew = true
  while (grew) {
    grew = false
    for (const u of left) {
      if (u.block || got.has(u.key) || u.zone !== zone) continue
      if (u.deps.every((d) => placed.has(d) || got.has(d))) {
        got.add(u.key)
        grew = true
      }
    }
  }
  return got.size
}

/** Al cambiar de zona: la de más alcance; en empate, la que se puede terminar; luego el nombre. */
function chooseZone(ready: Unit[], left: Unit[], placed: Set<string>): string | null {
  const zones = [...new Set(ready.map((u) => u.zone).filter((z): z is string => z !== null))]
  const score = new Map<string, number>()
  const rest = new Map<string, number>()
  for (const z of zones) {
    const n = reach(z, left, placed)
    score.set(z, n)
    rest.set(z, left.filter((u) => !u.block && u.zone === z).length - n)
  }
  zones.sort(
    (a, b) =>
      (score.get(b) as number) - (score.get(a) as number) ||
      (rest.get(a) as number) - (rest.get(b) as number) ||
      (a < b ? -1 : a > b ? 1 : 0),
  )
  return zones[0] ?? null
}

const byUnitOrder = (a: Unit, b: Unit) => a.level - b.level || a.id - b.id

/** Unidades en orden de dependencias: un bloque listo va ya; si no, se sigue en la zona. */
function placeUnits(units: Unit[]): Array<{ unit: Unit; zone: string | null }> {
  const placed = new Set<string>()
  const out: Array<{ unit: Unit; zone: string | null }> = []
  let left = [...units]
  let zone: string | null = null
  while (left.length > 0) {
    const ready = left.filter((u) => u.deps.every((d) => placed.has(d)))
    let next: Unit
    if (ready.length === 0) {
      // Un ciclo en los datos: se coloca la de menor nivel para no colgarse.
      next = [...left].sort(byUnitOrder)[0]
      zone = next.zone ?? zone
    } else {
      const block = ready.find((u) => u.block)
      if (block) next = block
      else {
        const inZone = (z: string | null) => ready.filter((u) => u.zone === null || u.zone === z)
        let here = zone === null ? [] : inZone(zone)
        if (here.length === 0) {
          zone = chooseZone(ready, left, placed)
          here = inZone(zone)
        }
        next = here.sort(byUnitOrder)[0]
      }
    }
    placed.add(next.key)
    left = left.filter((u) => u !== next)
    out.push({ unit: next, zone: next.block ? null : (next.zone ?? zone) })
    if (next.block) zone = null
  }
  return out
}

function buildUnits(
  ids: number[],
  blocks: Block[],
  quest: (id: number) => PlannerQuest,
  needed: Set<number>,
): Unit[] {
  const blockOf = new Map<number, number>()
  blocks.forEach((b, i) => b.quests.forEach((q) => blockOf.set(q, i)))
  const keyOf = (id: number) => (blockOf.has(id) ? `b${blockOf.get(id)}` : String(id))
  const depsOf = (key: string, members: number[]) => {
    const deps = new Set<string>()
    for (const m of members) {
      for (const p of quest(m).prereqs) if (needed.has(p) && keyOf(p) !== key) deps.add(keyOf(p))
    }
    return [...deps]
  }
  const singles: Unit[] = ids
    .filter((id) => !blockOf.has(id))
    .map((id) => ({
      key: String(id),
      quests: [id],
      block: null,
      level: quest(id).level,
      id,
      zone: quest(id).zone,
      deps: depsOf(String(id), [id]),
    }))
  const grouped: Unit[] = blocks.map((b, i) => ({
    key: `b${i}`,
    quests: b.quests,
    block: b,
    level: Math.min(...b.quests.map((q) => quest(q).level)),
    id: Math.min(...b.quests),
    zone: null,
    deps: depsOf(`b${i}`, b.quests),
  }))
  return [...singles, ...grouped]
}

/** Parada tras parada: las misiones seguidas de la misma zona forman una sola. */
function toStops(
  placements: Array<{ unit: Unit; zone: string | null }>,
  asked: (id: number) => RouteQuest,
  quest: (id: number) => PlannerQuest,
): RouteStop[] {
  const stops: RouteStop[] = []
  for (const { unit, zone } of placements) {
    if (unit.block) {
      const quests = [...unit.block.quests].sort(byLevelThenId(quest)).map(asked)
      stops.push({ kind: 'dungeons', quests, runs: unit.block.runs })
      continue
    }
    const last = stops[stops.length - 1]
    if (last && last.kind === 'zone' && last.zone === zone) last.quests.push(asked(unit.id))
    else stops.push({ kind: 'zone', zone, quests: [asked(unit.id)] })
  }
  return stops
}

/** La ruta para los Dofus elegidos (`picked`, slugs) con lo que el personaje aún no hizo. */
export function planRoute(
  data: PlannerData,
  picked: string[],
  isDone: (id: number) => boolean,
): Route {
  const quest = (id: number) => data.quests[String(id)]
  const { ids, askedBy } = collectNeeded(data, picked, isDone)
  const needed = new Set(ids)
  const free = makeFree(needed, quest)
  const blocks = buildBlocks(buildRuns(ids, quest, free), free)
  const units = buildUnits(ids, blocks, quest, needed)
  const asked = (id: number): RouteQuest => ({ id, dofus: askedBy.get(id) ?? [] })
  const stops = toStops(placeUnits(units), asked, quest)
  let saved = 0
  for (const b of blocks) for (const r of b.runs) saved += r.quests.length - 1
  return { stops, total: ids.length, saved }
}
