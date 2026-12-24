// @vitest-environment happy-dom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { writeCharacters } from '@/lib/checklists/progress/character'
import {
  followProgress,
  onProgressChange,
  type ProgressView,
} from '@/lib/checklists/progress/follow'
import { setSoul, setSoulCount } from '@/lib/checklists/progress/souls'
import {
  commitProgress,
  emptyGone,
  emptyProgress,
  onProgressWrite,
  PROGRESS_KEY,
  readProgress,
  updateProgress,
  type Progress,
} from '@/lib/checklists/progress/store'
import { toEntries } from '@/lib/progress-sync/entries'
import { QUEUE_KEY, readQueue, readState, writeState } from '@/lib/progress-sync/queue'
import { captureUnsent } from '@/lib/progress-sync/sync'

// SA-44. Un solo almacén del progreso: quien escribe parte de lo guardado en ese momento y quien
// mira se entera una vez de cada cambio, venga de esta página, de otra pestaña o de volver atrás.

const soul =
  (id: number, at = 1) =>
  (p: Progress) =>
    setSoul(p, id, true, at)
const souls = () => Object.keys(readProgress(localStorage).souls).sort()
/** Lo que hace otra pestaña: escribe, y el navegador avisa a esta con `storage`. */
const otherTab = (change: (p: Progress) => Progress, tell = true) => {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(change(readProgress(localStorage))))
  if (tell) window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
}
let views: ProgressView[]
const follow = (
  onChange = vi.fn(),
  options = {},
  storage: Parameters<typeof followProgress>[0] = localStorage,
) => {
  const view = followProgress(storage, onChange, options)
  views.push(view)
  return { view, onChange }
}

beforeEach(() => {
  localStorage.clear()
  views = []
})
afterEach(() => views.forEach((view) => view.stop()))

describe('escribir', () => {
  it('parte de lo guardado, no de lo que la vista tenía: dos pestañas a la vez no se pisan', () => {
    const { view } = follow()
    // La otra pestaña escribe y el aviso aún no llega (o se perdió: la página estaba dormida).
    otherTab(soul(62), false)
    expect(view.update(soul(63))).toBe(true)
    expect(souls()).toEqual(['62', '63'])
    expect(Object.keys(view.progress.souls).sort()).toEqual(['62', '63'])
  })

  it('no devuelve lo que se quitó del navegador: apartarlo al entrar, cerrar sesión (9262c3a9)', () => {
    updateProgress(localStorage, soul(62))
    const { view } = follow()
    localStorage.removeItem(PROGRESS_KEY)
    view.update(soul(63))
    expect(souls()).toEqual(['63'])
  })

  it('si otra isla escribe al enterarse, la que escribió se entera y no se lo pisa después', () => {
    const { view, onChange } = follow()
    const other = followProgress(localStorage, () => other.update(soul(64)))
    views.push(other)
    view.update(soul(62))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(Object.keys(view.progress.souls).sort()).toEqual(['62', '64'])
    view.update(soul(63))
    expect(souls()).toEqual(['62', '63', '64'])
  })

  it('la cantidad de un alma pasa por el mismo sitio', () => {
    const { view } = follow()
    view.update((p) => setSoulCount(p, 62, 3, 5))
    expect(readProgress(localStorage)).toMatchObject({ souls: { 62: 5 }, soulCounts: { 62: 3 } })
  })

  it('sin cambios no escribe ni avisa', () => {
    const { view, onChange } = follow()
    const other = follow()
    expect(view.update((p) => p)).toBe(true)
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
    expect(other.onChange).not.toHaveBeenCalled()
  })
})

describe('enterarse', () => {
  it('las demás vistas de la página, una vez y con lo nuevo; quien escribe, no', () => {
    const writer = follow()
    const reader = follow()
    writer.view.update(soul(62))
    expect(writer.onChange).not.toHaveBeenCalled()
    expect(reader.onChange).toHaveBeenCalledTimes(1)
    expect(Object.keys(reader.view.progress.souls)).toEqual(['62'])
  })

  it('lo de otra pestaña, y todo borrado (sin clave)', () => {
    const { view, onChange } = follow()
    otherTab(soul(62))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(Object.keys(view.progress.souls)).toEqual(['62'])
    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(view.progress).toEqual(emptyProgress())
  })

  it('al volver con atrás, lo que cambió mientras la página dormía', () => {
    const { view, onChange } = follow()
    otherTab(soul(62), false)
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(Object.keys(view.progress.souls)).toEqual(['62'])
  })

  it('un aviso de otra clave, o sin nada nuevo, no molesta', () => {
    const { onChange } = follow()
    window.dispatchEvent(new StorageEvent('storage', { key: 'otra' }))
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('varias escrituras juntas avisan una vez, al final, con todo escrito', () => {
    const seen: string[][] = []
    const stop = onProgressChange(() => seen.push([...souls(), localStorage.getItem('estado')!]))
    commitProgress(() => {
      updateProgress(localStorage, soul(62))
      commitProgress(() => updateProgress(localStorage, soul(63)))
      localStorage.setItem('estado', 'listo')
    })
    expect(seen).toEqual([['62', '63', 'listo']])
    commitProgress(() => {})
    expect(seen).toHaveLength(1)
    stop()
  })

  it('si las escrituras juntas fallan a medias, avisa de lo que sí se escribió', () => {
    const { onChange } = follow()
    expect(() =>
      commitProgress(() => {
        updateProgress(localStorage, soul(62))
        throw new Error('a medias')
      }),
    ).toThrow('a medias')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('parada, no se entera de nada', () => {
    const { view, onChange } = follow()
    view.stop()
    otherTab(soul(62))
    updateProgress(localStorage, soul(63))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('con el almacenamiento lleno o bloqueado', () => {
  const full = () => {
    let blocked = true
    return {
      free: () => (blocked = false),
      storage: {
        getItem: (key: string) => localStorage.getItem(key),
        setItem: (key: string, value: string) => {
          if (blocked) throw new DOMException('lleno', 'QuotaExceededError')
          localStorage.setItem(key, value)
        },
      },
    }
  }

  it('dice que no y no cambia nada', () => {
    const { view } = follow(vi.fn(), {}, full().storage)
    expect(view.update(soul(62))).toBe(false)
    expect(view.progress).toEqual(emptyProgress())
  })

  it('con keepUnsaved sigue a la vista y entra con la siguiente que sí cabe', () => {
    const { free, storage } = full()
    const { view } = follow(vi.fn(), { keepUnsaved: true }, storage)
    expect(view.update(soul(62))).toBe(false)
    expect(Object.keys(view.progress.souls)).toEqual(['62'])
    free()
    expect(view.update(soul(63))).toBe(true)
    expect(souls()).toEqual(['62', '63'])
  })

  it('lo que se ve sin haber cabido se cuenta a la sincronización; lo que no quedó, no', () => {
    const told: [string[], boolean][] = []
    onTestFinished(
      onProgressWrite((_before, after, _storage, saved) => {
        told.push([Object.keys(JSON.parse(after).souls), saved])
      }),
    )
    const { free, storage } = full()
    const plain = follow(vi.fn(), {}, storage)
    expect(plain.view.update(soul(61))).toBe(false)
    expect(told).toEqual([])
    const { view } = follow(vi.fn(), { keepUnsaved: true }, storage)
    view.update(soul(62))
    view.update(soul(63))
    free()
    view.update(soul(64))
    expect(told).toEqual([
      [['62'], false],
      [['62', '63'], false],
      [['62', '63', '64'], true],
    ])
  })

  describe('lo que no cupo es del personaje que lo marcó', () => {
    const active = (id: string) => {
      const character = { id, name: id, server: null, head: null, readOnly: false }
      writeCharacters(localStorage, { v: 1, active: id, list: [character] })
    }

    it('lo que solo se enseña tampoco pasa a él', () => {
      active('lin')
      const { view } = follow()
      view.show(soul(62))
      expect(view.refresh()).toBe(false)
      active('kiwi')
      expect(view.refresh()).toBe(true)
      expect(view.progress.souls).toEqual({})
    })

    it('al cambiar a otro que tiene guardado lo mismo, no pasa a él', () => {
      active('lin')
      updateProgress(localStorage, soul(60))
      const { free, storage } = full()
      const { view, onChange } = follow(vi.fn(), { keepUnsaved: true }, storage)
      view.update(soul(62))
      expect(Object.keys(view.progress.souls)).toEqual(['60', '62'])
      // Kiwi tiene justo lo mismo que Lin tenía guardado: el texto no cambia.
      commitProgress(() => {
        updateProgress(localStorage, (p) => ({ ...p }))
        active('kiwi')
      })
      expect(onChange).toHaveBeenCalled()
      expect(Object.keys(view.progress.souls)).toEqual(['60'])
      free()
      view.update(soul(63))
      expect(souls()).toEqual(['60', '63'])
    })

    it('tampoco si el cambio fue en otra pestaña y aún no se supo', () => {
      active('lin')
      const { free, storage } = full()
      const { view } = follow(vi.fn(), { keepUnsaved: true }, storage)
      view.update(soul(62))
      active('kiwi')
      free()
      view.update(soul(63))
      expect(souls()).toEqual(['63'])
    })
  })

  it('bloqueado del todo, lo marcado dura lo que la página', () => {
    const no = () => {
      throw new DOMException('no', 'SecurityError')
    }
    const { view } = follow(vi.fn(), { keepUnsaved: true }, { getItem: no, setItem: no })
    expect(view.update(soul(62))).toBe(false)
    expect(view.update(soul(63))).toBe(false)
    expect(Object.keys(view.progress.souls)).toEqual(['62', '63'])
  })

  it('si una lectura falla, la vista no se vacía ni borra lo guardado al marcar', () => {
    otherTab(soul(62), false)
    let fails = false
    const { view, onChange } = follow(
      vi.fn(),
      {},
      {
        getItem: (key) => {
          if (fails) throw new DOMException('no', 'SecurityError')
          return localStorage.getItem(key)
        },
        setItem: (key, value) => localStorage.setItem(key, value),
      },
    )
    fails = true
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect(onChange).not.toHaveBeenCalled()
    expect(view.update(soul(63))).toBe(false)
    expect(souls()).toEqual(['62'])
    fails = false
    expect(view.update(soul(63))).toBe(true)
    expect(souls()).toEqual(['62', '63'])
  })

  it('lo que solo se enseña no se guarda', () => {
    const { view } = follow()
    view.show(soul(62))
    expect(Object.keys(view.progress.souls)).toEqual(['62'])
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
  })
})

describe('la hora de cada cambio la pone la vista', () => {
  const at = (now: number) => vi.spyOn(Date, 'now').mockReturnValue(now)
  const toggle = (id: number, on: boolean) => (p: Progress, now: number) => setSoul(p, id, on, now)
  afterEach(() => vi.restoreAllMocks())

  it('es la de ahora mientras la clave no tenga una posterior', () => {
    updateProgress(localStorage, soul(62, 9000))
    at(500)
    const { view } = follow()
    view.update(toggle(63, true))
    expect(view.progress.souls).toEqual({ 62: 9000, 63: 500 })
  })

  it('con el reloj hacia atrás, lo último que se marca gana a lo anterior de esa clave', () => {
    const { view } = follow()
    const last = () => toEntries(readProgress(localStorage))[0]
    at(1000)
    view.update(toggle(62, true))
    at(500)
    view.update(toggle(62, false))
    expect(last()).toMatchObject({ key: '62', at: 1001, removed: true })
    at(300)
    view.update(toggle(62, true))
    expect(last()).toEqual({ kind: 'soul', key: '62', at: 1002 })
  })

  it('solo cambia la hora de lo que lo necesita: una hora equivocada no pasa a otras claves', () => {
    updateProgress(localStorage, (p) => soul(63, 100)(soul(62, 1000)(p)))
    at(500)
    const { view } = follow()
    view.update((p, now) => [62, 63].reduce((next, id) => setSoul(next, id, false, now), p))
    expect(view.progress.gone?.souls).toEqual({ 62: 1001, 63: 500 })
  })

  it('un paso y las misiones que dejó terminadas siguen compartiendo hora', () => {
    const quest = (time: number) => ({ o: 'done' as const, by: { c: 1, s: 'a' }, at: time })
    updateProgress(localStorage, (p) => ({ ...p, steps: { a: { done: false, at: 1000 } } }))
    at(500)
    const { view } = follow()
    view.update((p, now) => ({
      ...p,
      steps: { a: { done: true, at: now }, b: { done: true, at: now } },
      quests: { 1: quest(now), 2: quest(400) },
    }))
    expect(view.progress.steps).toEqual({ a: { done: true, at: 1001 }, b: { done: true, at: 500 } })
    expect(view.progress.quests).toEqual({ 1: quest(1001), 2: quest(400) })
  })

  it('desmarcar en la misma hora en que ya se desmarcó una vez también cuenta como cambio', () => {
    const { view } = follow()
    updateProgress(localStorage, (p) => ({
      ...soul(62, 900)(p),
      gone: { ...emptyGone(), souls: { 62: 500 } },
    }))
    at(500)
    view.update(toggle(62, false))
    expect(view.progress.gone?.souls).toEqual({ 62: 901 })
  })

  it('una copia restaurada conserva sus horas', () => {
    updateProgress(localStorage, soul(62, 400))
    at(500)
    const { view } = follow()
    view.update(() => soul(63, 100)(emptyProgress()))
    expect(view.progress.souls).toEqual({ 63: 100 })
  })

  it('con el reloj por detrás de lo ya apuntado, lo marcado entra en la cola, y nada más', () => {
    updateProgress(localStorage, soul(62, 9000))
    writeState(localStorage, { v: 1, profile: 'p', capturedAt: 9000, leftOut: true })
    at(500)
    follow().view.update(toggle(63, true))
    expect(readQueue(localStorage)).toEqual([{ kind: 'soul', key: '63', at: 500 }])
    expect(readState(localStorage).capturedAt).toBe(9000)
  })

  /** Cabe el progreso y no la cola. */
  const queueFull = {
    getItem: (key: string) => localStorage.getItem(key),
    setItem: (key: string, value: string) => {
      if (key === QUEUE_KEY) throw new DOMException('lleno', 'QuotaExceededError')
      localStorage.setItem(key, value)
    },
  }

  it('si tampoco cabe en la cola, su hora pasa la de lo ya apuntado: sale en la próxima carga', () => {
    updateProgress(localStorage, soul(62, 9000))
    writeState(localStorage, { v: 1, profile: 'p', capturedAt: 9000 })
    at(500)
    const { view, onChange } = follow(vi.fn(), {}, queueFull)
    view.update(toggle(63, true))
    expect(view.progress.souls).toEqual({ 62: 9000, 63: 9001 })
    expect(onChange).not.toHaveBeenCalled()
    captureUnsent(localStorage)
    expect(readQueue(localStorage)).toEqual([{ kind: 'soul', key: '63', at: 9001 }])
  })

  it('y sale también si otra isla escribe al enterarse', () => {
    updateProgress(localStorage, soul(62, 9000))
    writeState(localStorage, { v: 1, profile: 'p', capturedAt: 9000 })
    at(500)
    const { view, onChange } = follow(vi.fn(), {}, queueFull)
    const heard = vi.fn(() => void other.update(toggle(70, true)))
    const { view: other } = follow(heard, {}, queueFull)
    view.update(toggle(63, true))
    expect(heard).toHaveBeenCalledOnce()
    // La que escribió ve también lo de la otra, y las dos marcas salen hacia la cuenta.
    expect(onChange).toHaveBeenCalledOnce()
    expect(Object.keys(view.progress.souls).sort()).toEqual(['62', '63', '70'])
    captureUnsent(localStorage)
    expect(readQueue(localStorage).map(({ key }) => key)).toEqual(['63', '70'])
  })

  it('sin personaje atado no hay cuenta a la que enviarlo', () => {
    writeState(localStorage, { v: 1, capturedAt: 9000 })
    at(500)
    follow().view.update(toggle(63, true))
    expect(readQueue(localStorage)).toEqual([])
  })
})

it('solo el almacén escribe el progreso: lo demás pasa por updateProgress o por una vista', () => {
  const writing = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .map((file) => join('src', file))
    .filter(
      (file) => /\.tsx?$/.test(file) && /\b(write|save)Progress\b/.test(readFileSync(file, 'utf8')),
    )
  expect(writing.sort()).toEqual([
    'src/lib/checklists/progress/follow.ts',
    'src/lib/checklists/progress/store.ts',
  ])
})
