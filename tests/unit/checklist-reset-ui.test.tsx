// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ProgressDialogs } from '@/components/checklist/ProgressDialogs'
import { startProgress } from '@/components/checklist/progress-ui'
import { startSouls } from '@/components/checklist/souls-ui'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'
import { emptyProgress, PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'
import type { Progress } from '@/lib/checklists/progress/store'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { fromEntries, toEntries } from '@/lib/progress-sync/entries'
import { writeState } from '@/lib/progress-sync/queue'

// «Reiniciar el progreso» desde la página: lo que borra cada opción y que el aviso diga lo que
// de verdad pasó. Los lectores decían que no podían reiniciar: el aviso salía igual sin borrar nada.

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
const here = { o: 'done' as const, by: { c: 1, s: 'a' }, at: 1 }
const elsewhere = { o: 'done' as const, by: { c: 7, s: 'x' }, at: 1 }
const character = (id: string, name: string, readOnly = false): Character => ({
  id,
  name,
  server: null,
  head: null,
  readOnly,
})

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const saved = () => readProgress(localStorage)
const save = (p: Partial<Progress>) =>
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...emptyProgress(), ...p }))
const toast = () => document.querySelector('.toast[data-visible]')?.textContent
const dialog = () => $<HTMLDialogElement>('[data-ck-dialog="reset"]')
const all = () => $<HTMLInputElement>('[data-ck-reset-all]')
const go = () => dialog().querySelector<HTMLButtonElement>('button[value="reset"]')!
const note = () => $('[data-ck-reset-note]').textContent
const parts = () => $<HTMLFieldSetElement>('[data-ck-reset-parts]')

let stop: (() => void) | undefined
const steps = () => {
  const ui = startProgress(data, { pick: vi.fn(), refilter: vi.fn() })
  stop = () => ui.destroy()
}
const souls = () => {
  stop = startSouls({ souls: [62, 63] } as Parameters<typeof startSouls>[0])
}
const press = () => $('[data-ck-tool="reset"]').click()
async function open() {
  press()
  await vi.waitFor(() => expect(dialog().open).toBe(true))
}
const check = (box: HTMLInputElement, on: boolean) => {
  box.checked = on
  box.dispatchEvent(new Event('change', { bubbles: true }))
}

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = renderToStaticMarkup(
    <>
      <button data-ck-tool="reset" />
      <ProgressDialogs />
    </>,
  )
})
afterEach(() => {
  stop?.()
  stop = undefined
  document.querySelector('.toast')?.removeAttribute('data-visible')
  vi.unstubAllGlobals()
})

describe('el de esta checklist, el de por defecto', () => {
  // Con Premium las checklists comparten lo hecho: es donde el aviso cuenta lo de fuera.
  beforeEach(() => void (document.documentElement.dataset.premium = ''))
  afterEach(() => void delete document.documentElement.dataset.premium)

  it('sin Premium borra lo que ve esta checklist, y lo compartido de antes sigue en las demás', async () => {
    delete document.documentElement.dataset.premium
    const shared = { 11: here, 12: elsewhere }
    save({ quests: { ...shared, '1:11': { ...here, at: 2 }, '7:11': { ...elsewhere, at: 2 } } })
    steps()
    await open()
    dialog().close('reset')
    expect(saved().quests).toEqual({ ...shared, '7:11': { ...elsewhere, at: 2 } })
    expect(toast()).toBe('Progreso reiniciado.')
    await open()
    expect($('[data-ck-reset-count="steps"]').textContent).toBe('(0)')
  })

  it('borra lo suyo y lo dice', async () => {
    save({ quests: { 11: here }, steps: { a: { done: true, at: 1 } }, souls: { 62: 1 } })
    steps()
    await open()
    expect(all().checked).toBe(false)
    expect($('[data-ck-reset-count="steps"]').textContent).toBe('(1)')
    dialog().close('reset')
    expect(saved().quests).toEqual({})
    expect(saved().steps).toEqual({})
    expect(saved().souls).toEqual({ 62: 1 })
    expect(toast()).toBe('Progreso reiniciado.')
  })

  it('lo hecho en otra checklist se queda, y el aviso lo cuenta', async () => {
    save({ quests: { 11: here, 12: elsewhere } })
    steps()
    await open()
    dialog().close('reset')
    expect(saved().quests).toEqual({ 12: elsewhere })
    expect(toast()).toBe(
      'Progreso reiniciado. 1 misión sigue hecha porque la terminaste fuera de esta checklist.',
    )
  })

  it('sin nada elegido, ni borra ni dice que borró', async () => {
    save({ quests: { 11: here } })
    steps()
    const before = localStorage.getItem(PROGRESS_KEY)
    await open()
    for (const box of parts().querySelectorAll('input')) check(box, false)
    dialog().close('reset')
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(before)
    expect(toast()).toBeUndefined()
  })

  it('solo los prerrequisitos: lo que queda hecho no viene a cuento', async () => {
    save({ quests: { 12: elsewhere }, prereqs: { '1:nivel': 1 } })
    steps()
    await open()
    check($('[data-ck-reset="steps"]'), false)
    dialog().close('reset')
    expect(saved().prereqs).toEqual({})
    expect(toast()).toBe('Progreso reiniciado.')
  })
})

describe('el de todo el progreso', () => {
  const FULL: Partial<Progress> = {
    quests: { 11: here, 12: elsewhere, 99: { o: 'done', at: 1 } },
    steps: { a: { done: true, at: 1 }, x: { done: true, at: 1 } },
    prereqs: { '7:nivel': 1 },
    owned: { 44: 1 },
    souls: { 62: 1, 500: 1 },
  }
  const nothing = { quests: {}, steps: {}, prereqs: {}, owned: {}, souls: {} }

  for (const [page, start] of Object.entries({ pasos: steps, almas: souls })) {
    it(`desde una checklist de ${page}, borra el de todas`, async () => {
      save(FULL)
      start()
      await open()
      check(all(), true)
      expect(parts().disabled).toBe(true)
      go().click()
      await vi.waitFor(() => expect(toast()).toBe('Se borró todo tu progreso.'))
      expect(saved()).toMatchObject(nothing)
      expect(dialog().open).toBe(false)
    })
  }

  it('cancelar no borra nada, y la casilla no sigue marcada la próxima vez', async () => {
    save(FULL)
    steps()
    const before = saved()
    await open()
    check(all(), true)
    dialog().close('cancel')
    expect(saved()).toEqual(before)
    await open()
    expect(all().checked).toBe(false)
    expect(parts().disabled).toBe(false)
    dialog().close()
    expect(saved()).toEqual(before)
  })

  it('una copia de seguridad de antes lo devuelve', async () => {
    save({ quests: { 11: here } })
    steps()
    const before = saved()
    await open()
    check(all(), true)
    go().click()
    await vi.waitFor(() => expect(saved().quests).toEqual({}))
    const file = { app: 'ta-web', kind: 'checklist-progress', v: 1, progress: before }
    const input = $<HTMLInputElement>('[data-ck-restore]')
    Object.defineProperty(input, 'files', {
      value: [new File([JSON.stringify(file)], 'copia.json')],
    })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await vi.waitFor(() => expect(toast()).toBe('Copia restaurada.'))
    expect(saved().quests[11]?.o).toBe('done')
  })

  it('con varios personajes dice de cuál es', async () => {
    const lin = character('l', 'Lin')
    writeCharacters(localStorage, { v: 1, active: 'l', list: [lin, character('k', 'Kiwi')] })
    steps()
    await open()
    expect($('[data-ck-reset-who]').textContent).toContain('solo el de Lin')
  })
})

describe('el de todo el progreso, con sesión', () => {
  /** La cuenta: lo suyo, que otro aparato pudo cambiar sin que este navegador lo haya traído. */
  const account = (p: Partial<Progress>) => ({ ...emptyProgress(), ...p })
  const serve = (p: Progress, status = 200) => {
    const get = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({ profile: 'l', now: Date.now(), entries: toEntries(p) }, { status }),
    )
    vi.stubGlobal('fetch', get)
    return get
  }
  const synced = (p: Progress) => mergeProgress(p, fromEntries(toEntries(saved())))
  beforeEach(() => void writeState(localStorage, { v: 1, profile: 'l' }))

  it('borra también lo que la cuenta tiene y este navegador aún no había traído', async () => {
    const ahead = Date.now() + 60_000
    const server = account({
      quests: { 11: here, 77: { o: 'done', at: 30 }, 78: { o: 'done', at: ahead } },
      souls: { 500: 1 },
    })
    const get = serve(server)
    save({ quests: { 11: here }, gone: { quests: { 77: 20 }, steps: {}, prereqs: {}, owned: {}, souls: {} } }) // prettier-ignore
    steps()
    await open()
    check(all(), true)
    go().click()
    await vi.waitFor(() => expect(toast()).toBe('Se borró todo tu progreso.'))
    expect(get.mock.calls[0]![0]).toBe('/api/progress?profile=l')
    expect(synced(server)).toMatchObject({ quests: {}, souls: {} })
  })

  it('sin poder leer la cuenta no borra nada, lo dice en el diálogo y deja reintentar', async () => {
    serve(account({}), 503)
    save({ quests: { 11: here } })
    steps()
    const before = saved()
    await open()
    check(all(), true)
    go().click()
    await vi.waitFor(() => expect(note()).toContain('No se borró nada'))
    expect(dialog().open).toBe(true)
    expect(saved()).toEqual(before)
    serve(account({}))
    go().click()
    await vi.waitFor(() => expect(toast()).toBe('Se borró todo tu progreso.'))
    expect(saved().quests).toEqual({})
  })

  it('cerrar mientras lee la cuenta lo cancela, aunque la respuesta llegue después', async () => {
    let answer!: (r: Response) => void
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => (answer = resolve)))
    save({ quests: { 11: here } })
    steps()
    const before = saved()
    await open()
    check(all(), true)
    go().click()
    dialog().close()
    await open()
    answer(Response.json({ now: 1, entries: [] }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(saved()).toEqual(before)
    expect(dialog().open).toBe(true)
  })

  describe('mientras lee la cuenta', () => {
    let answer: (r: Response) => void
    const late = async () => {
      answer(Response.json({ now: 1, entries: [] }))
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    beforeEach(async () => {
      vi.stubGlobal(
        'fetch',
        (_: string, init?: RequestInit) =>
          new Promise<Response>((resolve, reject) => {
            answer = resolve
            init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
          }),
      )
      save({ quests: { 11: here }, souls: { 500: 1 } })
      steps()
      await open()
      check(all(), true)
    })
    afterEach(() => void vi.useRealTimers())

    it('desmarcar la casilla lo cancela, y el reinicio normal responde enseguida', async () => {
      go().click()
      expect(note()).toBe('Borrando tu progreso…')
      check(all(), false)
      expect(note()).toBe('')
      const press = new MouseEvent('click', { bubbles: true, cancelable: true })
      go().dispatchEvent(press)
      expect(press.defaultPrevented).toBe(false)
      await late()
      expect(saved().souls).toEqual({ 500: 1 })
    })

    it('salir de la página lo cancela, aunque el diálogo no se cierre', async () => {
      const before = saved()
      go().click()
      stop?.()
      stop = undefined
      await late()
      expect(saved()).toEqual(before)
      expect(toast()).toBeUndefined()
    })

    it('si no responde a tiempo, lo dice y deja reintentar', async () => {
      const before = saved()
      vi.useFakeTimers()
      go().click()
      await vi.advanceTimersByTimeAsync(15_000)
      expect(note()).toContain('No se borró nada')
      expect(saved()).toEqual(before)
      go().click()
      expect(note()).toBe('Borrando tu progreso…')
    })
  })

  it('lo antiguo que espera a otro personaje no se da por traído; lo de este sí', async () => {
    serve(account({}))
    localStorage.setItem('silvestre:done', '[1]')
    steps()
    for (const [importTarget, migrated] of [
      ['k', []],
      ['l', ['silvestre']],
    ] as const) {
      writeState(localStorage, { v: 1, profile: 'l', importTarget })
      save({ quests: { 11: here } })
      await open()
      check(all(), true)
      go().click()
      await vi.waitFor(() => expect(toast()).toBe('Se borró todo tu progreso.'))
      expect(Object.keys(saved().migrated)).toEqual(migrated)
      document.querySelector('.toast')?.removeAttribute('data-visible')
    }
  })

  it('si el personaje cambió con el diálogo abierto, no se borra el del otro', async () => {
    serve(account({}))
    save({ quests: { 11: here } })
    steps()
    const before = saved()
    for (const total of [false, true]) {
      writeState(localStorage, { v: 1, profile: 'l' })
      await open()
      check(all(), total)
      writeState(localStorage, { v: 1, profile: 'k' })
      if (total) go().click()
      else dialog().close('reset')
      await vi.waitFor(() => expect(toast()).toContain('No se borró nada'))
      expect(saved()).toEqual(before)
      document.querySelector('.toast')?.removeAttribute('data-visible')
    }
  })

  for (const [page, start] of Object.entries({ pasos: steps, almas: souls })) {
    it(`en una de ${page}, la copia restaurada después gana a lo borrado ya sincronizado`, async () => {
      const server = account({ quests: { 11: here }, souls: { 62: 5 }, soulCounts: { 62: 3 } })
      serve(server)
      save(server)
      start()
      const copy = saved()
      await open()
      check(all(), true)
      go().click()
      await vi.waitFor(() => expect(toast()).toBe('Se borró todo tu progreso.'))
      const wiped = synced(server)
      expect(wiped).toMatchObject({ quests: {}, souls: {} })
      const input = $<HTMLInputElement>('[data-ck-restore]')
      const file = { app: 'ta-web', kind: 'checklist-progress', v: 1, progress: copy }
      Object.defineProperty(input, 'files', {
        value: [new File([JSON.stringify(file)], 'copia.json')],
      })
      input.dispatchEvent(new Event('change', { bubbles: true }))
      await vi.waitFor(() => expect(toast()).toBe('Copia restaurada.'))
      const after = synced(wiped)
      expect(after.quests[11]?.o).toBe('done')
      expect(Object.keys(after.souls)).toEqual(['62'])
      expect(after.soulCounts).toEqual({ 62: 3 })
    })
  }
})

describe('con un personaje de solo ver', () => {
  for (const [page, start] of Object.entries({ pasos: steps, almas: souls })) {
    it(`en una checklist de ${page} no se abre, y dice por qué`, async () => {
      const list = [character('l', 'Lin'), character('k', 'Kiwi', true)]
      writeCharacters(localStorage, { v: 1, active: 'k', list })
      save({ quests: { 11: here }, souls: { 62: 1 } })
      start()
      const before = localStorage.getItem(PROGRESS_KEY)
      press()
      await vi.waitFor(() => expect(toast()).toContain('Sin Premium no puedes marcar con Kiwi.'))
      expect(dialog().open).toBe(false)
      expect(localStorage.getItem(PROGRESS_KEY)).toBe(before)
    })
  }
})
