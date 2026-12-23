// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { followSteps } from '@/components/checklist/resume-step'
import { startResume } from '@/components/game/resume-island'
import { CHARACTER_KEY } from '@/lib/checklists/progress/character'
import { readResume } from '@/lib/resume/record'

// PREM-8: la isla apunta lo último que tocó el personaje activo. En una checklist, el paso de
// la casilla que cambió; en una guía, el paso que quedó en pantalla tras moverse por ella.

const NOW = Date.UTC(2026, 11, 17, 18)

function characters(active: string) {
  localStorage.setItem(
    CHARACTER_KEY,
    JSON.stringify({
      v: 1,
      active,
      list: [{ id: active, name: 'Lin', server: null, head: null, readOnly: false }],
    }),
  )
}

function checklistPage() {
  history.replaceState(null, '', '/checklist-nebuloso')
  document.body.innerHTML = `
    <main><h1>Checklist del Dofus Nebuloso</h1>
      <ol>
        ${[1, 2, 3]
          .map(
            (n) => `<li class="ck-row" data-n="${n}"><input type="checkbox" data-step-check="${n}">
              <a class="ck-row__b" href="#paso-${n}"><span class="ck-row__t">Paso de prueba ${n}</span></a></li>`,
          )
          .join('')}
      </ol>
      <article class="ck-step" id="paso-2" data-step="2"><input type="checkbox" class="quest">
        <div class="ck-q"><button type="button" data-q-hit aria-pressed="false"><span>Hecha</span></button></div>
        <button type="button" class="zoom">Ampliar</button></article>
    </main>`
}

function guidePage(tops: number[]) {
  history.replaceState(null, '', '/un-hierro-particular')
  document.body.innerHTML = `
    <main><h1>Un hierro particular</h1><ol>
      ${tops
        .map(
          (_, i) =>
            `<li class="qstep" id="paso-${i + 1}"><p>Texto del paso ${i + 1}. ${'Muy largo '.repeat(i === 1 ? 30 : 0)}</p></li>`,
        )
        .join('')}
    </ol></main>`
  const steps = document.querySelectorAll<HTMLElement>('li.qstep')
  steps.forEach((step, i) => {
    step.getBoundingClientRect = () => ({ top: tops[i]! }) as DOMRect
  })
}

const change = (target: Element) => target.dispatchEvent(new Event('change', { bubbles: true }))

beforeAll(() => {
  followSteps()
  startResume()
})

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  localStorage.clear()
  characters('lin')
  Object.defineProperty(window, 'innerHeight', { value: 1000, configurable: true })
})

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('checklists', () => {
  it('marcar la casilla de un paso lo apunta para el personaje activo', () => {
    checklistPage()
    change(document.querySelector('[data-step-check="3"]')!)
    expect(readResume(localStorage, 'lin')).toEqual({
      kind: 'checklist',
      path: '/checklist-nebuloso',
      title: 'Checklist del Dofus Nebuloso',
      n: 3,
      total: 3,
      step: 'Paso de prueba 3',
      at: NOW,
    })
  })

  it('una casilla dentro del paso abierto cuenta como ese paso', () => {
    checklistPage()
    change(document.querySelector('article .quest')!)
    expect(readResume(localStorage, 'lin')?.n).toBe(2)
  })

  it('marcar una misión del paso abierto (su botón) cuenta como ese paso', () => {
    checklistPage()
    document.querySelector<HTMLElement>('[data-q-hit] span')!.click()
    expect(readResume(localStorage, 'lin')?.n).toBe(2)
  })

  it('otro botón del paso (ampliar una imagen) no cuenta', () => {
    checklistPage()
    document.querySelector<HTMLElement>('.zoom')!.click()
    expect(readResume(localStorage, 'lin')).toBeNull()
  })

  it('otro personaje activo tiene lo suyo', () => {
    checklistPage()
    change(document.querySelector('[data-step-check="1"]')!)
    characters('kiwi')
    change(document.querySelector('[data-step-check="2"]')!)
    expect(readResume(localStorage, 'lin')?.n).toBe(1)
    expect(readResume(localStorage, 'kiwi')?.n).toBe(2)
  })

  it('una casilla fuera de los pasos no apunta nada', () => {
    checklistPage()
    const other = document.createElement('input')
    other.type = 'checkbox'
    document.body.append(other)
    change(other)
    expect(readResume(localStorage, 'lin')).toBeNull()
  })
})

describe('guías', () => {
  it('tras moverse por la guía, apunta el paso que quedó en pantalla', () => {
    guidePage([-900, 120, 700, 1600])
    window.dispatchEvent(new Event('scroll'))
    expect(readResume(localStorage, 'lin')).toBeNull()
    vi.advanceTimersByTime(1000)
    const entry = readResume(localStorage, 'lin')!
    expect(entry).toMatchObject({
      kind: 'guide',
      path: '/un-hierro-particular',
      title: 'Un hierro particular',
      n: 2,
      total: 4,
      at: NOW + 800,
    })
    expect(entry.step.startsWith('Texto del paso 2. Muy largo')).toBe(true)
    expect(entry.step.length).toBeLessThanOrEqual(141)
    expect(entry.step.endsWith('…')).toBe(true)
  })

  it('arriba del todo, antes del primer paso, no apunta nada', () => {
    guidePage([500, 1400])
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(1000)
    expect(readResume(localStorage, 'lin')).toBeNull()
  })

  it('en una página sin pasos, moverse no apunta nada', () => {
    history.replaceState(null, '', '/metalogros')
    document.body.innerHTML = '<main><h1>Metalogros</h1></main>'
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(1000)
    expect(readResume(localStorage, 'lin')).toBeNull()
  })
})
