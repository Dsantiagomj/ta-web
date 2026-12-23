import { describe, expect, it } from 'vitest'

import { mergeProgress } from '@/lib/checklists/progress/merge'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'
import {
  changedEntries,
  chunkEntries,
  fromEntries,
  isEntry,
  toEntries,
  type SyncEntry,
} from '@/lib/progress-sync/entries'
import { parseEntries } from '@/lib/members/progress'
import { dequeue, enqueue, readQueue, type SyncStorage } from '@/lib/progress-sync/queue'

// PROG-5. El progreso del navegador como entradas de /api/progress, y la cola donde esperan.

const STEP = '0b1c2d3e-0000-4000-8000-000000000001'

function sample(): Progress {
  const p = emptyProgress()
  p.quests['1203'] = { o: 'done', by: { c: 5, s: STEP }, at: 100 }
  p.quests['1204'] = { o: 2, at: 110 }
  p.steps[STEP] = { done: true, at: 120, auto: true }
  p.prereqs['5:armadura'] = 130
  p.owned['17994@orden'] = 140
  p.souls['62'] = 150
  p.gone = { quests: { '99': 160 }, steps: {}, prereqs: {}, owned: {}, souls: {} }
  return p
}

function memory(): SyncStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

describe('entradas del progreso', () => {
  it('cada clave sale como una entrada con su tipo y su hora, y las desmarcadas con removed', () => {
    const entries = toEntries(sample())
    expect(entries).toContainEqual({
      kind: 'quest',
      key: '1203',
      at: 100,
      value: { o: 'done', by: { c: 5, s: STEP } },
    })
    expect(entries).toContainEqual({
      kind: 'step',
      key: STEP,
      at: 120,
      value: { done: true, auto: true },
    })
    expect(entries).toContainEqual({ kind: 'soul', key: '62', at: 150 })
    expect(entries).toContainEqual({ kind: 'quest', key: '99', at: 160, removed: true })
    expect(entries).toHaveLength(7)
  })

  it('ida y vuelta: las entradas dan el mismo progreso (sin lo migrado)', () => {
    const back = fromEntries(toEntries(sample()))
    expect(back).toEqual({ ...sample(), migrated: {} })
  })

  it('una clave marcada y con borrado más viejo sale marcada; con borrado más nuevo, borrada', () => {
    const p = emptyProgress()
    p.quests['7'] = { o: 'done', at: 100 }
    p.gone = { quests: { '7': 90 }, steps: {}, prereqs: {}, owned: {}, souls: {} }
    expect(toEntries(p)).toEqual([{ kind: 'quest', key: '7', at: 100, value: { o: 'done' } }])
    p.gone.quests['7'] = 200
    expect(toEntries(p)).toEqual([{ kind: 'quest', key: '7', at: 200, removed: true }])
  })

  it('el servidor admite lo que el cliente envía (mismas claves y valores)', () => {
    const parsed = parseEntries(toEntries(sample()), 1_000)
    expect(parsed.ok).toBe(true)
  })

  it('lo que llega del servidor se mezcla con mergeProgress: gana lo más reciente', () => {
    const local = emptyProgress()
    local.quests['1'] = { o: 'done', at: 100 }
    local.quests['2'] = { o: 'done', at: 300 }
    const server = fromEntries([
      { kind: 'quest', key: '1', at: 200, removed: true },
      { kind: 'quest', key: '2', at: 250, removed: true },
      { kind: 'soul', key: '9', at: 50 },
      { kind: 'nada', key: 'x', at: 1 },
    ])
    const merged = mergeProgress(local, server)
    expect(merged.quests['1']).toBeUndefined()
    expect(merged.gone?.quests['1']).toBe(200)
    expect(merged.quests['2']).toEqual({ o: 'done', at: 300 })
    expect(merged.souls['9']).toBe(50)
  })

  it('changedEntries da solo lo que cambió entre dos copias', () => {
    const before = sample()
    const after = sample()
    after.souls['63'] = 200
    after.quests['1204'] = { o: 'done', at: 210 }
    expect(changedEntries(before, after).map((e) => `${e.kind}:${e.key}`)).toEqual([
      'quest:1204',
      'soul:63',
    ])
    expect(changedEntries(before, before)).toEqual([])
  })

  it('chunkEntries respeta 500 entradas y el tamaño por petición', () => {
    const many: SyncEntry[] = Array.from({ length: 1200 }, (_, i) => ({
      kind: 'soul',
      key: String(i),
      at: i,
    }))
    expect(chunkEntries(many).map((c) => c.length)).toEqual([500, 500, 200])
    const bytes = chunkEntries(many, 500, 2000).map((c) => JSON.stringify({ entries: c }).length)
    expect(Math.max(...bytes)).toBeLessThanOrEqual(2100)
    expect(chunkEntries(many, 500, 2000).flat()).toHaveLength(1200)
  })
})

describe('cola de escrituras', () => {
  it('guarda en localStorage, sustituye la misma clave y sobrevive a releerla', () => {
    const storage = memory()
    enqueue(storage, [{ kind: 'soul', key: '1', at: 10 }])
    enqueue(storage, [
      { kind: 'soul', key: '1', at: 20 },
      { kind: 'soul', key: '2', at: 21 },
    ])
    expect(readQueue(storage)).toEqual([
      { kind: 'soul', key: '1', at: 20 },
      { kind: 'soul', key: '2', at: 21 },
    ])
  })

  it('al confirmar, quita lo enviado pero deja lo que cambió mientras tanto', () => {
    const storage = memory()
    enqueue(storage, [
      { kind: 'soul', key: '1', at: 10 },
      { kind: 'soul', key: '2', at: 11 },
    ])
    const sent = readQueue(storage)
    enqueue(storage, [{ kind: 'soul', key: '1', at: 30 }])
    dequeue(storage, sent)
    expect(readQueue(storage)).toEqual([{ kind: 'soul', key: '1', at: 30 }])
  })

  it('una cola ilegible o con entradas rotas se lee vacía o sin ellas', () => {
    const storage = memory()
    storage.setItem('ta-web:progress-queue', '{no es json')
    expect(readQueue(storage)).toEqual([])
    storage.setItem(
      'ta-web:progress-queue',
      JSON.stringify({ v: 1, e: [{ kind: 'soul', key: '1', at: 1 }, { kind: 'x' }, 7] }),
    )
    expect(readQueue(storage)).toEqual([{ kind: 'soul', key: '1', at: 1 }])
  })
})

describe('el contador de almas en las entradas', () => {
  it('una alma con 2 o más lleva value {n}; con una, sin value como siempre', () => {
    const p = { ...emptyProgress(), souls: { '1': 10, '2': 20 }, soulCounts: { '2': 7 } }
    expect(toEntries(p)).toEqual([
      { kind: 'soul', key: '1', at: 10 },
      { kind: 'soul', key: '2', at: 20, value: { n: 7 } },
    ])
  })

  it('fromEntries reconstruye el contador; un valor que no vale cuenta como una', () => {
    const back = fromEntries([
      { kind: 'soul', key: '1', at: 10, value: { n: 4 } },
      { kind: 'soul', key: '2', at: 10, value: { n: 1 } },
      { kind: 'soul', key: '3', at: 10, value: { n: 1000 } },
      { kind: 'soul', key: '4', at: 10, value: 'x' },
      { kind: 'soul', key: '5', at: 10 },
    ])
    expect(back.souls).toEqual({ 1: 10, 2: 10, 3: 10, 4: 10, 5: 10 })
    expect(back.soulCounts).toEqual({ 1: 4 })
  })

  it('ida y vuelta, y un cambio solo del contador sale como cambiado', () => {
    const before = { ...emptyProgress(), souls: { '1': 10 }, soulCounts: { '1': 2 } }
    expect(fromEntries(toEntries(before))).toEqual(before)
    const after = { ...before, souls: { '1': 11 }, soulCounts: { '1': 3 } }
    expect(changedEntries(before, after)).toEqual([
      { kind: 'soul', key: '1', at: 11, value: { n: 3 } },
    ])
  })

  it('lo del planificador, que viene en la misma respuesta, no entra en el progreso ni en la cola', () => {
    const planner = { kind: 'planner', key: 'pick:ocre', at: 5, value: true }
    const quest = { kind: 'quest', key: '1203', at: 6, value: { o: 'done' } }
    expect(isEntry(planner)).toBe(false)
    expect(fromEntries([planner, quest] as SyncEntry[])).toEqual(
      fromEntries([quest] as SyncEntry[]),
    )
  })
})
