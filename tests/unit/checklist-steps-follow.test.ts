// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startProgress, type ProgressUi } from '@/components/checklist/progress-ui'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { parseBackup } from '@/lib/checklists/progress/backup'
import { markQuest } from '@/lib/checklists/progress/quest-done'
import { setSoul } from '@/lib/checklists/progress/souls'
import { SHARED_FOR_ALL_UNTIL } from '@/lib/checklists/progress/shared-until'
import { SHARED_UNTIL_KEY } from '@/lib/browser-storage/keys'
import { PROGRESS_KEY, readProgress, type Progress } from '@/lib/checklists/progress/store'

// Una checklist de pasos abierta mientras otra pestaña guarda: la siguiente marca parte
// siempre de lo que hay guardado, así que no borra lo que llegó mientras tanto.

const saved = () => readProgress(localStorage)
/** Lo que guarda otra pestaña, cuando su aviso aún no llegó (o la página estaba dormida). */
const otherTab = (change: (p: Progress) => Progress) =>
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(change(saved())))
/** Lo que un lector ya tiene guardado hoy, con todo lo que se puede guardar. */
const TODAY: Progress = {
  v: 1,
  quests: { 11: { o: 'done', by: { c: 1, s: 'a' }, at: 10 }, 900: { o: 3, by: { c: 7 }, at: 11 } },
  steps: {
    a: { done: true, at: 10 },
    z: { done: true, at: 12, auto: true },
    y: { done: false, at: 13 },
  },
  prereqs: { '7:nivel': 14 },
  owned: { '17994#pre': 15, 'x:Un texto#a': 16 },
  souls: { 62: 17, 500: 18 },
  soulCounts: { 62: 5 },
  migrated: { nebuloso: 19 },
  gone: { quests: { 901: 20 }, steps: {}, prereqs: {}, owned: { 44: 21 }, souls: { 501: 22 } },
}
const toast = () => document.querySelector<HTMLElement>('.toast[data-visible]')!

describe('una checklist de pasos', () => {
  const data: ChecklistIslandData = {
    checklistId: 1,
    slug: 'lista',
    version: '1',
    steps: [
      ['a', null, [[11, 'mandatory']]],
      ['b', null, [[12, 'mandatory']]],
    ],
    closes: [],
    prerequisites: ['nivel'],
    compositeKeys: [],
    optionalDoneBy: [],
    anyOf: [],
    completedBy: [],
    legacy: undefined,
    weights: [],
    objectives: {},
    prereqs: {},
    parents: {},
    checklists: {},
    legacyIds: {},
    names: {},
    items: [],
  }
  const quest = (id: number) =>
    document.querySelector<HTMLButtonElement>(`[data-q="${id}"] button`)!
  const pressed = (id: number) => quest(id).getAttribute('aria-pressed')
  let ui: ProgressUi
  const refilter = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = `
      <div class="ck-q" data-q="11" data-q-step="1"><button data-q-hit data-name="Once"></button></div>
      <div class="ck-q" data-q="12" data-q-step="2"><button data-q-hit data-name="Doce"></button></div>
      <input type="checkbox" data-pre-check="nivel">`
    ui = startProgress(data, { pick: vi.fn(), refilter })
  })
  afterEach(() => ui.destroy())

  it('lo que un lector ya tiene se queda igual: abrir no lo toca y marcar solo añade lo suyo', () => {
    ui.destroy()
    const text = JSON.stringify(TODAY)
    localStorage.setItem(PROGRESS_KEY, text)
    ui = startProgress(data, { pick: vi.fn(), refilter })
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(text)
    quest(12).click()
    // `w`: qué pestaña lo escribió (`Trail`, store.ts), fuera del progreso.
    const { quests, steps, w, ...rest } = JSON.parse(localStorage.getItem(PROGRESS_KEY)!)
    expect(Object.keys(w)).toHaveLength(1)
    // Sin Premium, la misión se guarda con su checklist delante (apart.ts).
    const { '1:12': mine, ...others } = quests
    const { b, ...before } = steps
    expect([mine.o, b.done]).toEqual(['done', true])
    expect({ ...rest, quests: others, steps: before }).toEqual(TODAY)
  })

  it('marcar no borra lo que otra pestaña guardó, aunque su aviso no haya llegado', () => {
    otherTab((p) => setSoul(markQuest(p, 11, true, 1), 62, true, 1))
    quest(12).click()
    expect(Object.keys(saved().quests).sort()).toEqual(['11', '1:12'])
    expect(saved().souls).toEqual({ 62: 1 })
    // Y lo de la otra pestaña queda pintado, con su paso.
    expect(pressed(11)).toBe('true')
    expect(saved().steps.a?.done).toBe(true)
  })

  it('sin Premium no sale lo que se hizo en otra checklist; con Premium, sí, y al perderlo se queda', async () => {
    const at = Math.max(Date.now(), SHARED_FOR_ALL_UNTIL + 1)
    otherTab((p) => ({ ...p, quests: { 11: { o: 'done', by: { c: 99, s: 'z' }, at } } }))
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect(pressed(11)).toBe('false')
    const root = document.documentElement
    root.setAttribute('data-premium', '')
    await vi.waitFor(() => expect(pressed(11)).toBe('true'))
    // Con Premium se guarda para todas.
    quest(12).click()
    expect(saved().quests['12']?.o).toBe('done')
    localStorage.setItem(SHARED_UNTIL_KEY, String(Math.max(at, Date.now()) + 1))
    root.removeAttribute('data-premium')
    await new Promise((done) => setTimeout(done))
    expect([pressed(11), pressed(12)]).toEqual(['true', 'true'])
    localStorage.removeItem(SHARED_UNTIL_KEY)
  })

  it('«Deshacer» quita lo marcado aquí y deja lo de la otra pestaña', async () => {
    otherTab((p) => markQuest(p, 11, true, 1))
    quest(12).click()
    toast().querySelector('button')!.click()
    await vi.dynamicImportSettled()
    expect(Object.keys(saved().quests)).toEqual(['11'])
    expect(pressed(12)).toBe('false')
  })

  it('«Deshacer» no hace nada si otra pestaña cambió algo después', async () => {
    quest(12).click()
    otherTab((p) => markQuest(p, 11, true, 1))
    toast().querySelector('button')!.click()
    await vi.dynamicImportSettled()
    expect(Object.keys(saved().quests).sort()).toEqual(['11', '1:12'])
    expect(pressed(11)).toBe('true')
  })

  it('la copia de seguridad lleva lo antiguo que no cabe al traerlo', async () => {
    ui.destroy()
    localStorage.setItem('silvestre:questObjective', JSON.stringify({ 11: 1 }))
    document.body.insertAdjacentHTML('beforeend', '<button data-ck-download></button>')
    const setItem = localStorage.setItem.bind(localStorage)
    const full = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === PROGRESS_KEY) throw new DOMException('lleno', 'QuotaExceededError')
      setItem(key, value)
    })
    const files: Blob[] = []
    const make = vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => {
      files.push(file as Blob)
      return 'blob:copia'
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      const one = { ...data, objectives: { 11: 1 } }
      ui = startProgress(one, { pick: vi.fn(), refilter })
      await vi.waitFor(() => expect(pressed(11)).toBe('true'))
      document.querySelector<HTMLElement>('[data-ck-download]')!.click()
      expect(Object.keys(parseBackup(await files[0]!.text())!.quests)).toEqual(['11'])
      expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    } finally {
      for (const spy of [full, make, click]) spy.mockRestore()
    }
  })

  it('la copia de seguridad lleva lo que otra pestaña guardó', async () => {
    document.body.insertAdjacentHTML('beforeend', '<button data-ck-download></button>')
    otherTab((p) => markQuest(p, 900, true, 5))
    const files: Blob[] = []
    const make = vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => {
      files.push(file as Blob)
      return 'blob:copia'
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    document.querySelector<HTMLElement>('[data-ck-download]')!.click()
    make.mockRestore()
    click.mockRestore()
    expect(Object.keys(parseBackup(await files[0]!.text())!.quests)).toEqual(['900'])
  })

  it('con un filtro puesto, lo que otra pestaña ya había marcado también se vuelve a filtrar', () => {
    document.body.insertAdjacentHTML('beforeend', '<button data-ck-f="todo"></button>')
    document.querySelector<HTMLElement>('[data-ck-f]')!.click()
    refilter.mockClear()
    otherTab((p) => markQuest(p, 11, true, 5))
    quest(11).click()
    expect(pressed(11)).toBe('true')
    expect(refilter).toHaveBeenCalled()
  })

  it('al volver con atrás enseña lo que cambió mientras la página dormía', () => {
    otherTab((p) => markQuest(p, 11, true, 1))
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    expect(pressed(11)).toBe('true')
  })
})
