// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ChecklistIslandData } from '@/lib/checklists/page'
import type { PosterProgressModel } from '@/lib/checklists/poster-progress'
import { PROGRESS_KEY, emptyProgress, parseProgress } from '@/lib/checklists/progress/store'
import {
  beginImport,
  findLocal,
  finishImport,
  groupRows,
  pendingLegacySources,
  selectedEntries,
} from '@/lib/progress-sync/import'
import { QUEUE_KEY, STATE_KEY, readQueue, readState } from '@/lib/progress-sync/queue'
import { createSync } from '@/lib/progress-sync/sync'

import { islandData, nebulosoDraft } from './helpers/nebuloso'

// PROG-6. La importación del primer inicio de sesión: qué se encuentra, cómo se agrupa, que no
// se escribe nada antes de confirmar y que lo antiguo no se borra hasta que el servidor confirma.

const NOW = 1_700_000_000_000
const STEP = '0b1c2d3e-0000-4000-8000-000000000001'

const legacyFixture = (name: string): Record<string, string> => {
  const { _: _comment, ...keys } = JSON.parse(
    readFileSync(
      path.resolve(__dirname, `../fixtures/legacy-checklist/local-storage/${name}.json`),
      'utf8',
    ),
  ) as Record<string, string>
  return keys
}

let island: ChecklistIslandData
beforeAll(async () => {
  island = {
    ...islandData(await nebulosoDraft()),
    checklistId: 1,
    checklists: { '1': 'Dofus Nebuloso', nebuloso: 'Dofus Nebuloso' },
    legacyIds: { nebuloso: 1 },
  }
})

function seed(keys: Record<string, string>) {
  window.localStorage.clear()
  for (const [key, value] of Object.entries(keys)) window.localStorage.setItem(key, value)
}

const tickets = () => {
  const p = emptyProgress()
  p.quests['1203'] = { o: 'done', at: 100 }
  p.quests['1204'] = { o: 'done', at: 110 }
  p.steps[STEP] = { done: true, at: 120 }
  p.souls['62'] = 130
  return p
}

beforeEach(() => window.localStorage.clear())

describe('qué hay en este navegador', () => {
  it('sin nada guardado no hay nada que ofrecer', async () => {
    expect((await findLocal(window.localStorage)).found).toBe(false)
  })

  it('con ta-web:progress, lo ofrece con sus entradas, y solo lee', async () => {
    seed({ [PROGRESS_KEY]: JSON.stringify(tickets()) })
    const write = vi.spyOn(Storage.prototype, 'setItem')
    const found = await findLocal(window.localStorage)
    expect(found.found).toBe(true)
    expect(found.entries.map((e) => `${e.kind}:${e.key}`).sort()).toEqual([
      `quest:1203`,
      `quest:1204`,
      `soul:62`,
      `step:${STEP}`,
    ])
    expect(write).not.toHaveBeenCalled()
    write.mockRestore()
  })

  it('con solo marcas de borrado no hay nada que ofrecer', async () => {
    const p = emptyProgress()
    p.gone = { quests: { '7': 100 }, steps: {}, prereqs: {}, owned: {}, souls: {} }
    seed({ [PROGRESS_KEY]: JSON.stringify(p) })
    expect((await findLocal(window.localStorage)).found).toBe(false)
  })

  it('con claves antiguas de silvestre-checklist sin pasar, las anuncia como pendientes', async () => {
    const keys = legacyFixture('nebuloso-current')
    seed(keys)
    const found = await findLocal(window.localStorage)
    expect(found.found).toBe(true)
    expect(found.legacy).toContain('nebuloso')
    expect(found.entries).toEqual([])
  })

  it('con los datos de una checklist, lo antiguo pasa por migrateLegacy, en memoria', async () => {
    const keys = legacyFixture('nebuloso-current')
    seed(keys)
    const before = { ...window.localStorage }
    const found = await findLocal(window.localStorage, { island, now: NOW })
    expect(found.progress.migrated.nebuloso).toBe(NOW)
    expect(found.entries.length).toBeGreaterThan(0)
    expect(found.legacy).not.toContain('nebuloso')
    // Nada escrito: lo de localStorage sigue igual.
    expect({ ...window.localStorage }).toEqual(before)
    expect(window.localStorage.getItem(PROGRESS_KEY)).toBeNull()
  })

  it('lo ya migrado no se ofrece otra vez', () => {
    expect(pendingLegacySources(['nebuloso:done'], { nebuloso: NOW })).toEqual([])
    // El Ocre también guarda lo suyo («cosecha:done»); el tema u otras claves no cuentan.
    expect(pendingLegacySources(['nebuloso:done', 'cosecha:done', 'ta-web:theme'], {})).toEqual([
      'cosecha',
      'nebuloso',
    ])
  })
})

describe('las filas del diálogo', () => {
  const models: PosterProgressModel[] = [
    { kind: 'souls', slug: 'ocre', souls: [62, 63] },
    {
      kind: 'steps',
      slug: 'nebuloso',
      egg: '/media/nebuloso-128.webp',
      id: 1,
      steps: [[STEP, [[1203, 'mandatory']]]],
      weights: [[1, [1]]],
      objectives: { 1203: 1 },
      prereqs: {},
      anyOf: [],
      completedBy: [],
    },
  ]
  const entries = () => findLocalSync()
  function findLocalSync() {
    return import('@/lib/progress-sync/entries').then((m) => m.toEntries(tickets()))
  }

  it('una fila por checklist con su porcentaje y lo suyo, y lo que no es de ninguna aparte', async () => {
    const all = await entries()
    const pct = vi.fn((_p: unknown, model: PosterProgressModel) =>
      model.kind === 'souls' ? 50 : 100,
    )
    const rows = groupRows(tickets(), all, models, pct, { all: 'Todo', other: 'Otras' })
    expect(rows.map((r) => [r.id, r.label, r.pct, r.entries.length])).toEqual([
      ['ocre', 'Ocre', 50, 1],
      ['nebuloso', 'Nebuloso', 100, 2],
      ['otras', 'Otras', undefined, 1],
    ])
  })

  it('cada fila lleva el nombre de su checklist; sin él, el del slug (UX-14)', async () => {
    const all = await entries()
    const named = models.map((model) =>
      model.slug === 'nebuloso' ? { ...model, name: 'Dofus Nebuloso' } : model,
    )
    const rows = groupRows(tickets(), all, named, () => 50, { all: 'Todo', other: 'Otras' })
    expect(rows.map((r) => [r.id, r.label])).toEqual([
      ['ocre', 'Ocre'],
      ['nebuloso', 'Dofus Nebuloso'],
      ['otras', 'Otras'],
    ])
  })

  it('cada fila lleva el huevo de su Dofus si la checklist tiene uno', async () => {
    const all = await entries()
    const rows = groupRows(tickets(), all, models, () => 50, { all: 'Todo', other: 'Otras' })
    expect(rows.map((r) => [r.id, r.egg])).toEqual([
      ['ocre', undefined],
      ['nebuloso', '/media/nebuloso-128.webp'],
      ['otras', undefined],
    ])
  })

  it('sin los datos de las checklists, una sola fila con todo y sin barra', async () => {
    const all = await entries()
    const rows = groupRows(tickets(), all, [], () => 0, { all: 'Todo', other: 'Otras' })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: 'todo', label: 'Todo' })
    expect(rows[0]!.pct).toBeUndefined()
    expect(rows[0]!.entries).toHaveLength(4)
  })

  it('subir lo elegido junta las filas marcadas sin repetir lo que comparten', async () => {
    const all = await entries()
    const rows = groupRows(tickets(), all, models, () => 100, { all: 'Todo', other: 'Otras' })
    expect(selectedEntries(rows, ['nebuloso'])).toHaveLength(2)
    expect(selectedEntries(rows, ['nebuloso', 'ocre', 'otras'])).toHaveLength(4)
    expect(selectedEntries(rows, [])).toEqual([])
  })
})

describe('confirmar y subir', () => {
  const ack = () =>
    vi
      .fn()
      .mockImplementation(
        async () => new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5 })),
      )

  it('hasta confirmar no se apunta nada: ni cola, ni estado, ni petición', async () => {
    seed({ [PROGRESS_KEY]: JSON.stringify(tickets()), ...legacyFixture('nebuloso-current') })
    const fetch = ack()
    await findLocal(window.localStorage)
    expect(fetch).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    expect(window.localStorage.getItem(STATE_KEY)).toBeNull()
  })

  it('al confirmar apunta el perfil y la cola, y al confirmar el servidor borra lo antiguo ya pasado', async () => {
    const legacy = legacyFixture('nebuloso-current')
    seed(legacy)
    const migrated = (await findLocal(window.localStorage, { island, now: NOW })).progress
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(migrated))
    const found = await findLocal(window.localStorage, { island, now: NOW })
    const fetch = ack()
    const sync = createSync({ storage: window.localStorage, fetch, locks: null })

    beginImport(window.localStorage, 'perfil-1', found.entries, sync)
    expect(readState(window.localStorage).profile).toBe('perfil-1')
    expect(readQueue(window.localStorage).length).toBe(found.entries.length)
    // Todavía nada se ha borrado.
    expect(window.localStorage.getItem('nebuloso:done')).not.toBeNull()

    expect(await finishImport(window.localStorage, sync, Object.keys(legacy))).toBe('ok')
    expect(readQueue(window.localStorage)).toEqual([])
    // Las claves antiguas ya pasadas se van; ta-web:progress se queda.
    for (const key of Object.keys(legacy)) {
      if (
        /^(nebuloso:(done|questPos|questObjective|prereqs|owned)$|dofus_nebuloso_clean)/.test(key)
      ) {
        expect(window.localStorage.getItem(key), key).toBeNull()
      }
    }
    // Lo que no es progreso (la versión de la guía, el modelo de objetos) no se toca.
    expect(window.localStorage.getItem('nebuloso:guide')).not.toBeNull()
    expect(window.localStorage.getItem('nebuloso:ownedModel')).not.toBeNull()
    expect(window.localStorage.getItem(PROGRESS_KEY)).not.toBeNull()
    sync.stop()
  })

  it('al confirmar solo una parte, lo que no se eligió no se sube al arrancar', async () => {
    const local = emptyProgress()
    local.quests['1203'] = { o: 'done', at: 100 }
    local.quests['1204'] = { o: 'done', at: 200 }
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(local))
    const fetch = ack()
    const sync = createSync({ storage: window.localStorage, fetch, locks: null })
    beginImport(
      window.localStorage,
      'perfil-1',
      [{ kind: 'quest', key: '1203', at: 100, value: { o: 'done' } }],
      sync,
    )
    expect(readQueue(window.localStorage).map((entry) => entry.key)).toEqual(['1203'])
    sync.stop()
  })

  it('si el servidor no confirma, no se borra nada de este navegador y la cola se queda', async () => {
    const legacy = legacyFixture('nebuloso-current')
    seed(legacy)
    const migrated = (await findLocal(window.localStorage, { island, now: NOW })).progress
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(migrated))
    const before = { ...window.localStorage }
    const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const sync = createSync({ storage: window.localStorage, fetch, locks: null })
    const found = await findLocal(window.localStorage)
    beginImport(window.localStorage, 'perfil-1', found.entries, sync)

    expect(await finishImport(window.localStorage, sync, Object.keys(legacy))).toBe('failed')
    for (const key of Object.keys(before)) {
      if (key !== STATE_KEY && key !== QUEUE_KEY) {
        expect(window.localStorage.getItem(key), key).toBe(before[key])
      }
    }
    expect(readQueue(window.localStorage).length).toBe(found.entries.length)
    sync.stop()
  })

  it('con la sesión caducada (401) dice «session» y no borra nada', async () => {
    seed({ [PROGRESS_KEY]: JSON.stringify(tickets()), 'nebuloso:done': '{}' })
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    const sync = createSync({ storage: window.localStorage, fetch, locks: null })
    const found = await findLocal(window.localStorage)
    beginImport(window.localStorage, 'perfil-1', found.entries, sync)
    expect(await finishImport(window.localStorage, sync)).toBe('session')
    expect(window.localStorage.getItem('nebuloso:done')).toBe('{}')
    expect(parseProgress(window.localStorage.getItem(PROGRESS_KEY)).quests['1203']).toBeDefined()
    sync.stop()
  })
})
