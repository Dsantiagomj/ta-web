// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { NumberedQuests } from '@/components/achievement/AchievementParts'
import {
  QuestDock,
  QuestDoneControl,
  QuestDoneTag,
  QuestEnd,
  QuestMarkTop,
} from '@/components/game/QuestDone'
import { CHARACTER_KEY } from '@/lib/checklists/progress/character'
import {
  emptyGone,
  emptyProgress,
  PROGRESS_KEY,
  readProgress,
} from '@/lib/checklists/progress/store'

// La isla de Premium de «Misiones hechas en toda la web» (QUEST-1..3) sobre el marcado real del
// servidor: la guía, una lista de misiones y una tarjeta del índice de Dofus.

const page = () => {
  const guide = renderToStaticMarkup(
    <main>
      <header className="qhead">
        <h1 className="qhead__title">Seis pies</h1>
        <QuestDoneTag />
        <QuestMarkTop id={5} />
        <div className="qhead__facts">
          <ul>
            <li className="row" data-q="4">
              <span>Previa</span>
            </li>
          </ul>
        </div>
      </header>
      <QuestEnd id={5} />
      <QuestDock id={5} />
    </main>,
  )
  const list = renderToStaticMarkup(
    <NumberedQuests
      quests={[
        { key: 1, link: false, questIds: [5], children: <p className="lq__t">Seis pies</p> },
        { key: 2, link: false, questIds: [6, 7], children: <p className="lq__t">De clase</p> },
        { key: 3, link: false, children: <p className="lq__t">Un enlace</p> },
      ]}
    />,
  )
  const card = '<li class="dcard-cell" data-q="5 6,7"><a class="dcard" href="/d">D</a></li>'
  document.body.innerHTML = guide + list + `<ul>${card}</ul>`
}

const seed = (quests: Record<string, { o: 'done'; at: number; by?: { c: number; s: string } }>) =>
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...readProgress(localStorage), quests }))

async function start() {
  vi.resetModules()
  const island = await import('@/components/game/quest-done-island')
  island.startQuestDone()
  // El mismo módulo del progreso que la isla: el que avisa de cada guardado.
  return import('@/lib/checklists/progress/store')
}

const guideButton = () => document.querySelector<HTMLButtonElement>('.qd__btn--on')!
const rowButtons = () => [...document.querySelectorAll<HTMLButtonElement>('.lq-done')]
const toast = () => document.querySelector('.toast[data-visible]')

beforeEach(() => {
  localStorage.clear()
  // Como hace el navegador: las islas de las pruebas anteriores son pestañas que siguen abiertas.
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
  page()
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('la guía de una misión', () => {
  it('activa el botón y marca la misión en el progreso de las checklists, con «Deshacer»', async () => {
    expect(guideButton().disabled).toBe(true)
    await start()
    const button = guideButton()
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-label')).toBe('Marcar «Seis pies» como hecha')

    button.click()
    expect(readProgress(localStorage).quests[5]).toMatchObject({ o: 'done' })
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.textContent).toBe('Hecha')
    expect(button.getAttribute('aria-label')).toBe('Desmarcar «Seis pies»')
    // «✓ Hecha» junto al título, con el nombre del personaje si lo hay.
    expect(document.querySelector<HTMLElement>('.qhead__done')!.hidden).toBe(false)
    expect(document.querySelector('.qhead__done-t')!.textContent).toBe('Hecha')
    expect(toast()?.textContent).toContain('«Seis pies» hecha')

    toast()!.querySelector('button')!.click()
    expect(readProgress(localStorage).quests[5]).toBeUndefined()
    expect(readProgress(localStorage).gone?.quests['5']).toBeTypeOf('number')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.textContent).toBe('Marcar como hecha')
  })

  it('el botón de arriba marca lo mismo que el del final, y los dos van a la par', async () => {
    const top = document.querySelector<HTMLButtonElement>('.qhead__mark')!
    expect(top.disabled).toBe(true)
    await start()
    expect(top.disabled).toBe(false)
    expect(top.textContent).toBe('Marcar como hecha')
    expect(top.getAttribute('aria-pressed')).toBe('false')

    top.click()
    expect(readProgress(localStorage).quests[5]).toMatchObject({ o: 'done' })
    expect(top.textContent).toBe('Hecha')
    expect(top.getAttribute('aria-pressed')).toBe('true')
    expect(guideButton().getAttribute('aria-pressed')).toBe('true')
    expect(toast()?.textContent).toContain('«Seis pies» hecha')

    guideButton().click()
    expect(readProgress(localStorage).quests[5]).toBeUndefined()
    expect(top.textContent).toBe('Marcar como hecha')
    expect(top.getAttribute('aria-pressed')).toBe('false')
  })

  it('marcar no borra lo que otra pestaña guardó, aunque su aviso no haya llegado', async () => {
    await start()
    seed({ 4: { o: 'done', at: 1 } })
    guideButton().click()
    expect(Object.keys(readProgress(localStorage).quests).sort()).toEqual(['4', '5'])
    // Y «Deshacer» quita solo lo de aquí.
    toast()!.querySelector('button')!.click()
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['4'])
  })

  it('«Deshacer» funciona también con el reloj por detrás de la marca anterior', async () => {
    const later = Date.now() + 3_600_000
    localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify({ ...emptyProgress(), gone: { ...emptyGone(), quests: { 5: later } } }),
    )
    await start()
    guideButton().click()
    expect(readProgress(localStorage).quests[5]?.at).toBe(later + 1)
    toast()!.querySelector('button')!.click()
    expect(readProgress(localStorage).quests[5]).toBeUndefined()
    expect(readProgress(localStorage).gone?.quests[5]).toBe(later + 2)
  })

  it('al volver con atrás enseña lo que otra página marcó', async () => {
    await start()
    seed({ 5: { o: 'done', at: 1 } })
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    expect(guideButton().getAttribute('aria-pressed')).toBe('true')
  })

  it('marca los prerrequisitos ya hechos', async () => {
    seed({ 4: { o: 'done', at: 1 } })
    await start()
    const mark = document.querySelector<HTMLElement>('li.row .qd-mini')!
    expect(mark.hidden).toBe(false)
    expect(mark.getAttribute('aria-label')).toBe('Hecha')
  })

  it('lo que marca otra cosa (una checklist, la sincronización) se pinta al momento', async () => {
    const store = await start()
    store.writeProgress(localStorage, {
      ...readProgress(localStorage),
      quests: { 5: { o: 'done', at: 2 } },
    })
    expect(guideButton().getAttribute('aria-pressed')).toBe('true')
  })

  it('si el navegador no deja guardar, lo dice y no cambia nada', async () => {
    await start()
    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    onTestFinished(() => spy.mockRestore())
    guideButton().click()
    expect(guideButton().getAttribute('aria-pressed')).toBe('false')
    expect(toast()?.textContent).toBe(
      'No se pudo guardar: el navegador no deja guardar el progreso.',
    )
  })
})

describe('el personaje y la barra del móvil', () => {
  const dock = () => document.querySelector<HTMLElement>('.qdock')!

  it('el botón del final y la marca de arriba dicen con qué personaje se marca', async () => {
    localStorage.setItem(
      CHARACTER_KEY,
      JSON.stringify({
        v: 1,
        active: 'lin',
        list: [{ id: 'lin', name: 'Lin', server: null, head: '/img/lin.webp', readOnly: false }],
      }),
    )
    await start()
    const who = document.querySelector<HTMLElement>('.qd__who')!
    expect(who.hidden).toBe(false)
    expect(who.textContent).toBe('Lin')
    expect(who.querySelector('img')!.getAttribute('src')).toBe('/img/lin.webp')
    guideButton().click()
    expect(document.querySelector('.qhead__done-t')!.textContent).toBe('Hecha · Lin')
  })

  it('sin personaje sincronizado no hay chip', async () => {
    await start()
    expect(document.querySelector<HTMLElement>('.qd__who')!.hidden).toBe(true)
  })

  it('la barra marca la misión, y se esconde al estar hecha', async () => {
    await start()
    const button = dock().querySelector<HTMLButtonElement>('.qdock__done')!
    expect(button.disabled).toBe(false)
    button.click()
    expect(readProgress(localStorage).quests[5]).toMatchObject({ o: 'done' })
    expect(dock().hasAttribute('data-off')).toBe(true)
  })

  it('con la misión sin hacer, la barra se muestra hasta llegar al final', async () => {
    const observers: Array<(entries: Partial<IntersectionObserverEntry>[]) => void> = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
          observers.push(callback)
        }
        observe() {}
        disconnect() {}
      },
    )
    onTestFinished(() => {
      vi.unstubAllGlobals()
    })
    await start()
    expect(dock().hasAttribute('data-off')).toBe(false)
    observers[0]!([{ isIntersecting: true, boundingClientRect: { top: 200 } as DOMRect }])
    expect(dock().hasAttribute('data-off')).toBe(true)
    observers[0]!([{ isIntersecting: false, boundingClientRect: { top: 1200 } as DOMRect }])
    expect(dock().hasAttribute('data-off')).toBe(false)
    // Un salto rápido (bajar al final y volver arriba) llega en un solo lote: manda la última.
    observers[0]!([
      { isIntersecting: true, boundingClientRect: { top: 200 } as DOMRect },
      { isIntersecting: false, boundingClientRect: { top: 1500 } as DOMRect },
    ])
    expect(dock().hasAttribute('data-off')).toBe(false)
  })
})

describe('las listas de misiones', () => {
  it('un círculo por fila con misión y «n de N misiones hechas» sobre la lista', async () => {
    seed({ 7: { o: 'done', at: 1 } })
    await start()
    expect(rowButtons()).toHaveLength(2)
    // La fila de alternativas está hecha con cualquiera de ellas.
    expect(rowButtons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    expect(document.querySelector('.lq-sum')!.textContent).toBe('1 de 2 misiones hechas50 %')

    rowButtons()[0]!.click()
    expect(readProgress(localStorage).quests[5]).toMatchObject({ o: 'done' })
    expect(document.querySelector('.lq-sum__t')!.textContent).toBe('2 de 2 misiones hechas')
    // Lo marcado en la lista sale también en la guía de la misma página.
    expect(guideButton().getAttribute('aria-pressed')).toBe('true')
  })

  describe('una fila cuyas misiones pide todas el juego («El safari de almas»)', () => {
    const quests = () => readProgress(localStorage).quests
    beforeEach(() => {
      document.body.innerHTML = renderToStaticMarkup(
        <NumberedQuests
          quests={[
            {
              key: 1,
              link: false,
              questIds: [737, 738, 739],
              allQuests: true,
              children: <p className="lq__t">El safari</p>,
            },
          ]}
        />,
      )
    })

    it('está hecha solo con todas, y el segundo toque completa las que faltan sin tocar la que había', async () => {
      const own = { o: 'done' as const, at: 1, by: { c: 1, s: 'nebuloso/1' } }
      seed({ 738: own })
      await start()
      expect(rowButtons()[0]!.getAttribute('aria-pressed')).toBe('false')
      expect(document.querySelector('.lq-sum__t')!.textContent).toBe('0 de 1 misiones hechas')

      rowButtons()[0]!.click()
      expect(Object.keys(quests()).sort()).toEqual(['737', '738', '739'])
      // La que ya estaba sigue igual: con su hora y con el paso de la checklist que la marcó.
      expect(quests()[738]).toEqual(own)
      expect(rowButtons()[0]!.getAttribute('aria-pressed')).toBe('true')
    })

    it('«Deshacer» quita solo lo que marcó, y desmarcarla las quita todas', async () => {
      seed({ 738: { o: 'done', at: 1 } })
      await start()
      rowButtons()[0]!.click()
      toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
      expect(quests()).toEqual({ 738: { o: 'done', at: 1 } })

      rowButtons()[0]!.click()
      rowButtons()[0]!.click()
      expect(quests()).toEqual({})
      toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
      expect(Object.keys(quests()).sort()).toEqual(['737', '738', '739'])
    })

    it('la guía que las explica marca y desmarca las mismas', async () => {
      document.body.innerHTML += renderToStaticMarkup(
        <main>
          <h1 className="qhead__title">El safari</h1>
          <QuestEnd id={737} shared={[737, 738, 739]} />
          <QuestDock id={737} shared={[737, 738, 739]} />
        </main>,
      )
      seed({ 737: { o: 'done', at: 1 } })
      await start()
      expect(guideButton().getAttribute('aria-pressed')).toBe('false')
      guideButton().click()
      expect(Object.keys(quests()).sort()).toEqual(['737', '738', '739'])
      expect(guideButton().getAttribute('aria-pressed')).toBe('true')
      expect(rowButtons()[0]!.getAttribute('aria-pressed')).toBe('true')
      guideButton().click()
      expect(quests()).toEqual({})
      document.querySelector<HTMLButtonElement>('.qdock__done')!.click()
      expect(Object.keys(quests()).sort()).toEqual(['737', '738', '739'])
    })
  })

  it('una fila de alternativas sin hacer marca la primera; desmarcarla desmarca las hechas', async () => {
    await start()
    const alternatives = rowButtons()[1]!
    alternatives.click()
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['6'])
    seed({ 6: { o: 'done', at: 1 }, 7: { o: 'done', at: 1 } })
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    alternatives.click()
    expect(readProgress(localStorage).quests).toEqual({})
  })
})

describe('el índice de Dofus', () => {
  it('cada tarjeta dice cuánto llevas: «50 %», y «Completo» con todo', async () => {
    seed({ 7: { o: 'done', at: 1 } })
    await start()
    const bar = document.querySelector<HTMLElement>('.dcard__done')!
    expect(bar.querySelector('.dcard__done-p')!.textContent).toBe('50 %')
    expect(bar.getAttribute('aria-label')).toBe('50 % de sus misiones hechas')
    expect(bar.style.getPropertyValue('--ratio')).toBe('0.5')

    guideButton().click()
    expect(bar.querySelector('.dcard__done-p')!.textContent).toBe('Completo')
  })
})

describe('la navegación del cliente', () => {
  it('pinta lo que llega después a la página', async () => {
    await start()
    const next = document.createElement('div')
    next.innerHTML = renderToStaticMarkup(
      <main>
        <header className="qhead">
          <h1 className="qhead__title">Otra</h1>
        </header>
        <QuestDoneControl id={9} />
      </main>,
    )
    document.body.append(next)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => setTimeout(resolve, 20))
    const other = next.querySelector<HTMLButtonElement>('.qd__btn--on')!
    expect(other.disabled).toBe(false)
    expect(other.getAttribute('aria-label')).toBe('Marcar «Otra» como hecha')
  })
})

it('deshacer recupera el objetivo y el origen de la misión a medias', async () => {
  const { writeProgress } = await start()
  const p = readProgress(localStorage)
  p.quests[5] = { o: 42, by: { c: 1, s: 'a' }, at: 12 }
  writeProgress(localStorage, p)
  guideButton().click()
  toast()!.querySelector('button')!.click()
  const result = readProgress(localStorage)
  expect(result.quests[5]).toMatchObject({ o: 42, by: { c: 1, s: 'a' } })
  expect(result.quests[5].at).toBeGreaterThan(12)
})

it('deshacer no toca la misma misión de otro personaje', async () => {
  const { STATE_KEY } = await import('@/lib/progress-sync/queue')
  localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'lin' }))
  await start()
  guideButton().click()
  const undo = toast()!.querySelector('button')!
  const before = readProgress(localStorage)
  localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi' }))
  window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
  undo.click()
  expect(readProgress(localStorage)).toEqual(before)
})
