// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { NumberedQuests } from '@/components/achievement/AchievementParts'
import { QuestDoneControl } from '@/components/game/QuestDone'
import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'

// La isla de Premium de «Misiones hechas en toda la web» (QUEST-1..3) sobre el marcado real del
// servidor: la guía, una lista de misiones y una tarjeta del índice de Dofus.

const page = () => {
  const guide = renderToStaticMarkup(
    <header className="qhead">
      <h1 className="qhead__title">Seis pies</h1>
      <QuestDoneControl id={5} />
      <div className="qhead__facts">
        <ul>
          <li className="row" data-q="4">
            <span>Previa</span>
          </li>
        </ul>
      </div>
    </header>,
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

const seed = (quests: Record<string, { o: 'done'; at: number }>) =>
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
const toast = () => document.querySelector('.qd-toast')

beforeEach(() => {
  localStorage.clear()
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
    expect(document.querySelector<HTMLElement>('.qd__note')!.hidden).toBe(false)
    expect(toast()?.textContent).toContain('«Seis pies» hecha')

    toast()!.querySelector('button')!.click()
    expect(readProgress(localStorage).quests[5]).toBeUndefined()
    expect(readProgress(localStorage).gone?.quests['5']).toBeTypeOf('number')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.textContent).toBe('Marcar como hecha')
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
      <header className="qhead">
        <h1 className="qhead__title">Otra</h1>
        <QuestDoneControl id={9} />
      </header>,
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
