// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ProgressStrip } from '@/components/checklist/ProgressStrip'
import { StepDetail } from '@/components/checklist/StepDetail'
import { StepList } from '@/components/checklist/StepList'
import { GuideSteps } from '@/components/game/GuideBody'
import { ChecklistOverlay } from '@/components/game/overlay/ChecklistOverlay'
import {
  firstPending,
  nextInStep,
  nextStep,
  readChecklist,
  readStepHtml,
  startAt,
} from '@/components/game/overlay/read-checklist'
import { overlayButtonStrings as opener } from '@/components/game/overlay/button-strings'
import { overlaySearchStrings as f } from '@/components/game/overlay/search-strings'
import {
  checklistOverlayStrings as c,
  overlaySettingsStrings as o,
  overlayStrings as s,
} from '@/components/game/overlay/strings'
import { AccountButton } from '@/components/site/AccountButton'
import { resetEntries } from '@/components/site/search'
import type { ChecklistView, NeedRowView, QuestRowView, StepView } from '@/lib/checklists/page'
import { STEP_REQUEST } from '@/lib/checklists/step-url'
import type { GuideStep, RichTextState } from '@/lib/guides/page'

// «Encima del juego» en las checklists, misión a misión (checklist-encima S1-S5): una misión a la
// vez, con su guía de Torrente Arcano, y «Hecha» marca en la página y pasa a la siguiente.

vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn() }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
vi.mock('@/components/game/resume-island', () => ({ startResume: vi.fn() }))
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const quest = (dofusId: number, name: string, extra: Partial<QuestRowView> = {}): QuestRowView => ({
  dofusId,
  name,
  kind: 'mandatory',
  ...extra,
})

const step = (n: number, label: string, quests: QuestRowView[], zone?: string): StepView => ({
  stepId: `s${n}`,
  n,
  label,
  ...(zone && { zone }),
  segments: [{ kind: 'plain', parts: [`Habla con el rey del paso ${n}.`] }],
  hasStop: false,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests,
  needs: [],
  bosses: [],
  note: null,
  search: '',
})

const steps: StepView[] = [
  step(
    1,
    'El rey y yo',
    [
      quest(11, 'Sangre fría', { href: '/guias/sangre-fria', level: 20 }),
      quest(12, 'Toma de conciencia', { kind: 'take' }),
      quest(13, 'A medias', {
        href: '/guias/a-medias',
        route: {
          objectives: [
            { kind: 'npc', text: 'Ve a ver a Wello' },
            { kind: 'fight', text: 'Vence a 1 x Rey Nidas' },
          ],
          lines: [{ at: 1, kind: 'stop', text: 'Avanza hasta vencer al Rey Nidas.' }],
        },
      }),
      quest(14, 'El último hierro', { href: '/guias/el-ultimo-hierro' }),
    ],
    'Astrub',
  ),
  step(2, 'Segundo paso', [quest(21, 'La forja', { href: '/guias/la-forja' })]),
  step(3, 'Sin misiones', []),
]

const need = (key: string, name: string, extra: Partial<NeedRowView> = {}): NeedRowView => ({
  key,
  name,
  quantity: 2,
  kind: 'item',
  icon: { src: `/icons/${key}.webp`, width: 64, height: 64 },
  ...extra,
})
steps[0]!.needs = [
  {
    category: 'resources',
    title: 'Recursos',
    rows: [need('ganzua', 'Ganzúa'), need('hierro', 'Hierro')],
  },
] as StepView['needs']

/** La página de la checklist como la pinta el servidor: la lista de pasos y cada paso. */
const pageHtml = (loaded = steps.map((one) => one.n)) =>
  renderToStaticMarkup(<StepList steps={steps} slug="dofus-nebuloso" />) +
  steps
    .filter((one) => loaded.includes(one.n))
    .map(stepHtml)
    .join('')

const stepHtml = (one: StepView) =>
  renderToStaticMarkup(<StepDetail step={one} last={steps.length} />)

const paragraph = (value: string) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [
        { type: 'paragraph', version: 1, children: [{ type: 'text', text: value, version: 1 }] },
      ],
    },
  }) as unknown as RichTextState

/** La guía completa de una misión, como la sirve la web: sus pasos con capturas. */
const guidePage = (text: string) => {
  const guide: GuideStep[] = [
    {
      key: 'p1',
      blocks: [
        { kind: 'richText', key: 't1', content: paragraph(`${text}: habla con Oto.`) },
        {
          kind: 'image',
          key: 'a',
          image: { src: '/img/a.webp', width: 800, height: 470 },
          alt: 'Captura',
          priority: false,
          coordinates: { x: 4, y: -2 },
        },
      ],
    },
    { key: 'p2', blocks: [{ kind: 'richText', key: 't2', content: paragraph('Vuelve.') }] },
  ]
  return `<!doctype html><html><body><h1>${text}</h1><ul class="needs__items"><li class="row"><span>1 × Combate de ${text}</span></li></ul>${renderToStaticMarkup(<GuideSteps steps={guide} />)}</body></html>`
}

/** Lo que hace progress-ui.ts al arrancar: enciende los controles (data-ck-wait se queda) y pinta. */
function wake(root: ParentNode) {
  for (const node of root.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
    '[data-ck-wait]',
  )) {
    node.disabled = false
  }
  for (const row of root.querySelectorAll<HTMLElement>('.ck-q')) row.dataset.state ??= 'todo'
}

/** Una misión con candado, como la pinta progress-ui.ts: hecha, apagada y con su motivo. */
function lockQuest(row: HTMLElement, why: string) {
  row.dataset.state = 'done'
  const hit = row.querySelector<HTMLButtonElement>('[data-q-hit]')!
  hit.setAttribute('aria-pressed', 'true')
  hit.disabled = true
  const lock = row.querySelector<HTMLElement>('[data-ck-lock]')!
  lock.textContent = why
  lock.hidden = false
}

/**
 * La isla de la checklist, en pequeño: marca y desmarca misiones y pasos como progress-ui.ts.
 * Un personaje de solo lectura no cambia nada.
 */
function fakeIsland({ readOnly = false } = {}) {
  wake(document)
  const onClick = (event: MouseEvent) => {
    const target = event.target as Element
    const hit = target.closest<HTMLButtonElement>('[data-q-hit]')
    const complete = target.closest<HTMLButtonElement>('[data-complete]')
    if (readOnly) return
    if (hit) {
      const on = hit.getAttribute('aria-pressed') !== 'true'
      hit.setAttribute('aria-pressed', String(on))
      hit.closest<HTMLElement>('.ck-q')!.dataset.state = on ? 'done' : 'todo'
    } else if (complete) {
      const on = complete.getAttribute('aria-pressed') !== 'true'
      complete.setAttribute('aria-pressed', String(on))
      const row = document.querySelector(`.ck-row[data-n="${complete.dataset.complete}"]`)
      row?.toggleAttribute('data-done', on)
    }
  }
  const onChange = (event: Event) => {
    const box = event.target as HTMLInputElement
    if (!box.matches('[data-own]')) return
    if (readOnly) box.checked = !box.checked
    box.closest('.ck-need')!.toggleAttribute('data-owned', box.checked)
  }
  document.addEventListener('click', onClick)
  document.addEventListener('change', onChange)
  return () => {
    document.removeEventListener('click', onClick)
    document.removeEventListener('change', onChange)
  }
}

// En la web baja al acercarse al botón, antes del clic.
beforeAll(async () => void (await import('@/components/game/overlay/ChecklistWindow')))

describe('el hueco de «Encima del juego» en la franja del progreso', () => {
  const view = { slug: 'dofus-nebuloso', name: 'Dofus Nebuloso', steps } as unknown as ChecklistView

  it('la franja lo pinta vacío, con la checklist a la que pertenece', () => {
    const markup = renderToStaticMarkup(<ProgressStrip view={view} />)
    expect(markup).toMatch(/<span[^>]*data-overlay-checklist="dofus-nebuloso"[^>]*><\/span>/)
    expect(markup).not.toContain('Encima del juego')
  })
})

describe('quién recibe el botón en la checklist', () => {
  let root: Root
  const member = (plan: 'free' | 'premium' | 'lapsed') => ({
    signedIn: true as const,
    name: 'Mariana',
    email: 'mariana@ejemplo.test',
    avatar: null,
    premium: plan === 'premium',
    plan,
    profiles: [],
  })

  beforeEach(() => {
    const view = { slug: 'dofus-nebuloso', name: 'Dofus', steps } as unknown as ChecklistView
    document.body.innerHTML = `<h1>Dofus Nebuloso</h1>${renderToStaticMarkup(<ProgressStrip view={view} />)}`
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}'))),
    )
  })
  afterEach(async () => {
    await act(async () => root?.unmount())
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function mount(plan: 'free' | 'premium' | 'lapsed') {
    const host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => root.render(<AccountButton member={member(plan)} />))
    await act(async () => {})
    await act(async () => {})
  }

  it('Premium lo tiene, dentro del hueco', async () => {
    await mount('premium')
    const slot = document.querySelector('[data-overlay-checklist]')!
    await vi.waitFor(() =>
      expect(slot.querySelector(`button[aria-label="${opener.openChecklist}"]`)).not.toBeNull(),
    )
  })

  it('con cuenta gratis o Premium terminado, no', async () => {
    await mount('free')
    expect(document.querySelector(`button[aria-label="${opener.openChecklist}"]`)).toBeNull()
    await act(async () => root.unmount())
    await mount('lapsed')
    expect(document.querySelector(`button[aria-label="${opener.openChecklist}"]`)).toBeNull()
  })
})

describe('lo que la ventana lee de la checklist', () => {
  beforeEach(() => {
    document.body.innerHTML = pageHtml()
  })

  it('cada paso con sus misiones, en orden, y cómo se marca cada una', () => {
    const read = readChecklist(document)
    expect(read.map((one) => [one.n, one.label, one.zone, one.quests.length])).toEqual([
      [1, 'El rey y yo', 'Astrub', 4],
      [2, 'Segundo paso', '', 1],
      [3, 'Sin misiones', '', 0],
    ])
    const [first, take, stop] = read[0]!.quests
    expect(first).toMatchObject({ id: '11', name: 'Sangre fría', mark: 'quest', level: 'Niv. 20' })
    expect(first!.href).toMatch(/^https?:\/\/[^/]+\/guias\/sangre-fria$/)
    expect(take).toMatchObject({ mark: 'take', href: null })
    expect(stop).toMatchObject({ mark: 'stop', lines: ['Avanza hasta vencer al Rey Nidas.'] })
    expect(readStepHtml(document, 1)).toContain('Habla con el rey del paso 1.')
    expect(readStepHtml(document, 9)).toBe('')
  })

  it('antes de que la isla arranque todo está apagado, pero nada tiene candado', () => {
    const [first] = readChecklist(document)
    expect(first!.quests.map((one) => one.locked)).toEqual([false, false, false, false])
    expect(first!.needs.map((one) => one.locked)).toEqual([false, false])
  })

  it('lo hecho, lo que espera y el candado salen de lo que pintó la isla', () => {
    const rows = document.querySelectorAll<HTMLElement>('.ck-q')
    wake(document)
    rows[0]!.dataset.state = 'done'
    lockQuest(rows[3]!, 'Hecha en el paso 9')
    document.querySelector('.ck-row[data-n="2"]')!.setAttribute('data-done', '')
    const read = readChecklist(document)
    expect(read[0]!.quests[0]).toMatchObject({ state: 'done', locked: false })
    expect(read[0]!.quests[3]).toMatchObject({ lock: 'Hecha en el paso 9', locked: true })
    expect(read[1]!.done).toBe(true)
  })
})

describe('los pasos que la página todavía no lleva', () => {
  it('están en la lista, sin misiones y por cargar; su fila dice si vienen o fallaron', () => {
    document.body.innerHTML = pageHtml([1])
    const row = document.querySelector<HTMLElement>('.ck-row[data-n="2"]')!
    row.dataset.done = ''
    expect(readChecklist(document).map((one) => [one.n, one.label, one.load, one.done])).toEqual([
      [1, 'El rey y yo', 'ready', false],
      [2, 'Segundo paso', 'loading', true],
      [3, 'Sin misiones', 'loading', false],
    ])
    row.dataset.ckLoad = 'error'
    expect(readChecklist(document)[1]!.load).toBe('error')
    row.dataset.ckLoad = 'stale'
    expect(readChecklist(document)[1]!.load).toBe('stale')
  })
})

describe('a qué misión pasa la ventana', () => {
  const at = (states: string[]) => {
    document.body.innerHTML = pageHtml()
    document
      .querySelectorAll<HTMLElement>('.ck-step[data-step="1"] .ck-q')
      .forEach((row, index) => (row.dataset.state = states[index]))
    return readChecklist(document)
  }

  it('a la siguiente sin hacer del paso, también las que solo se toman o se dejan a medias', () => {
    const read = at(['done', 'todo', 'todo', 'todo'])
    expect(nextInStep(read[0]!, 0)).toBe(1)
    expect(nextInStep(read[0]!, 1)).toBe(2)
    expect(nextInStep(read[0]!, 2)).toBe(3)
  })

  it('sin nada después, vuelve a la primera que quedó por marcar', () => {
    const read = at(['todo', 'todo', 'todo', 'done'])
    expect(nextInStep(read[0]!, 3)).toBe(0)
  })

  it('con todas las que se marcan hechas, el paso está para completarse', () => {
    const read = at(['done', 'todo', 'stop', 'done'])
    expect(nextInStep(read[0]!, 3)).toBe(-1)
  })

  it('el paso siguiente sin hacer, y su primera misión pendiente', () => {
    const read = at(['done', 'todo', 'todo', 'todo'])
    expect(nextStep(read, 0)).toBe(1)
    expect(firstPending(read[0]!)).toBe(1)
    read[1]!.done = true
    read[2]!.done = true
    expect(nextStep(read, 0)).toBe(-1)
  })

  it('empieza en el paso abierto en la página, en su primera misión pendiente', () => {
    const read = at(['done', 'todo', 'todo', 'todo'])
    expect(startAt(read, 1)).toEqual({ step: 0, quest: 1 })
    expect(startAt(read, 2)).toEqual({ step: 1, quest: 0 })
    expect(startAt(read, null)).toEqual({ step: 0, quest: 1 })
  })
})

describe('«Encima del juego» en la checklist, misión a misión', () => {
  let host: HTMLDivElement
  let root: Root
  let listeners: Map<string, () => void>
  let pip: Document
  let fakeWin: Window
  let stopIsland: () => void
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = pageHtml()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    pip = document.implementation.createHTMLDocument('')
    listeners = new Map()
    fakeWin = {
      document: pip,
      closed: false,
      focus: vi.fn(),
      close: vi.fn(),
      addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
      navigator: { clipboard: { writeText: vi.fn(async () => {}) } },
      localStorage,
    } as unknown as Window
    fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/guias/a-medias')
        ? new Response('', { status: 500 })
        : new Response(guidePage(decodeURIComponent(url.split('/').pop()!))),
    )
    vi.stubGlobal('fetch', fetchMock)
    stopIsland = fakeIsland()
  })

  afterEach(() => {
    act(() => root.unmount())
    stopIsland()
    delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const button = () => host.querySelector<HTMLButtonElement>('.enc-open')!
  const inWindow = (selector: string) => pip.querySelector<HTMLElement>(selector)
  const main = () => inWindow('.ovm__main') as HTMLButtonElement
  const title = () => inWindow('.ovm__t')!.textContent
  const pageQuest = (id: number) => document.querySelector<HTMLElement>(`.ck-q[data-q="${id}"]`)!
  const here = () => ({
    rows: [...document.querySelectorAll<HTMLElement>('.ck-row[data-overlay-here]')].map(
      (row) => row.dataset.n,
    ),
    quests: [...document.querySelectorAll<HTMLElement>('.ck-q[data-overlay-here]')].map(
      (row) => row.dataset.q,
    ),
  })

  async function open() {
    const requestWindow = vi.fn(async () => fakeWin)
    ;(window as { documentPictureInPicture?: unknown }).documentPictureInPicture = { requestWindow }
    await act(async () => root.render(<ChecklistOverlay title="Dofus Nebuloso" />))
    await act(async () => button().click())
    return requestWindow
  }

  it('abre la ventana pequeña en la misión pendiente del paso abierto, marcada en la página', async () => {
    const requestWindow = await open()
    expect(requestWindow).toHaveBeenCalledWith({ width: 320, height: 440 })
    expect(pip.title).toBe(opener.windowTitle('Dofus Nebuloso'))
    expect(inWindow('.ov__where')!.textContent).toBe(c.where(1, 3))
    expect(inWindow('.ovm__k')!.textContent).toBe(`${c.quest(1, 4)} · Niv. 20`)
    expect(title()).toBe('Sangre fría')
    expect(inWindow('.ovm__step summary')!.textContent).toContain('El rey y yo')
    expect(inWindow('.ovm__step')!.textContent).toContain('Habla con el rey del paso 1.')
    expect(pip.querySelectorAll('.ovm__dots button')).toHaveLength(4)
    expect(main().textContent).toBe(c.markDone)
    expect(here()).toEqual({ rows: ['1'], quests: ['11'] })
    expect(button().dataset.open).toBe('')
  })

  it('la misión trae su guía de Torrente Arcano, paso a paso, no los objetivos de DofusDB', async () => {
    await open()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/guias\/sangre-fria$/),
      expect.anything(),
    )
    await vi.waitFor(() => expect(pip.querySelectorAll('.ovg__step')).toHaveLength(2))
    expect(inWindow('.ovg__step')!.textContent).toContain('sangre-fria: habla con Oto.')
    expect(inWindow('.ovg [data-copy="/travel 4,-2"]')).not.toBeNull()
    expect(inWindow('.ovm__guide a')!.getAttribute('href')).toMatch(/\/guias\/sangre-fria$/)
    await act(async () => inWindow('.ov__shots-btn')!.click())
    expect(pip.querySelectorAll('.ov__shots img')).toHaveLength(1)
  })

  it('«Hecha» la marca en la página y pasa a la siguiente sin hacer del paso', async () => {
    await open()
    await act(async () => main().click())
    expect(pageQuest(11).dataset.state).toBe('done')
    await vi.waitFor(() => expect(title()).toBe('Toma de conciencia'))
    await vi.waitFor(() => expect(here().quests).toEqual(['12']))
  })

  it('las que solo se toman pasan sin marcar; las que se dejan a medias, «Llegué hasta aquí»', async () => {
    await open()
    await act(async () => main().click())
    await vi.waitFor(() => expect(title()).toBe('Toma de conciencia'))
    expect(main().textContent).toBe(c.nextQuest)
    await act(async () => main().click())
    await vi.waitFor(() => expect(title()).toBe('A medias'))
    expect(inWindow('.ovm__stop')!.textContent).toContain('Avanza hasta vencer al Rey Nidas.')
    expect(main().textContent).toBe(c.reached)
    await act(async () => main().click())
    expect(pageQuest(13).dataset.state).not.toBe('done')
    await vi.waitFor(() => expect(title()).toBe('El último hierro'))
  })

  it('si la guía no carga, o la misión no tiene, lo dice con el enlace a la web', async () => {
    await open()
    await act(async () => pip.querySelectorAll<HTMLElement>('.ovm__dots button')[2]!.click())
    await vi.waitFor(() => expect(inWindow('.ovm__wait')!.textContent).toContain(c.guideFailed))
    await act(async () => pip.querySelectorAll<HTMLElement>('.ovm__dots button')[1]!.click())
    expect(inWindow('.ovm__wait')!.textContent).toBe(c.noGuide)
  })

  it('al marcar la última, el paso se completa en la página y sigue el próximo pendiente', async () => {
    for (const id of [11, 13]) pageQuest(id).dataset.state = id === 11 ? 'done' : 'stop'
    await open()
    expect(title()).toBe('Toma de conciencia')
    await act(async () => pip.querySelectorAll<HTMLElement>('.ovm__dots button')[3]!.click())
    await act(async () => main().click())
    await vi.waitFor(() => expect(title()).toBe('La forja'))
    expect(document.querySelector('[data-complete="1"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(inWindow('.toast[data-visible]')!.textContent).toBe(c.stepDone(1, 2))
    await vi.waitFor(() => expect(here()).toEqual({ rows: ['2'], quests: ['21'] }))
  })

  it('un paso sin misiones se completa desde la ventana', async () => {
    await open()
    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    })
    expect(inWindow('.ov__where')!.textContent).toBe(c.where(1, 3))
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      })
    }
    expect(inWindow('.ov__where')!.textContent).toBe(c.where(3, 3))
    expect(inWindow('.ovm__none')!.textContent).toBe(c.noQuests)
    expect(main().textContent).toBe(c.completeStep(3))
    await act(async () => main().click())
    expect(document.querySelector('[data-complete="3"]')!.getAttribute('aria-pressed')).toBe('true')
  })

  const ownBox = (name: string) =>
    pip.querySelector<HTMLInputElement>(`.ovm__stepneeds input[aria-label="Ya tengo ${name}"]`)!
  const pageBox = (name: string) =>
    document.querySelector<HTMLInputElement>(`.ck-step [aria-label="Ya tengo ${name}"]`)!

  it('Necesitarás del paso, plegado, con sus casillas: marcan las de la página', async () => {
    await open()
    const fold = inWindow('.ovm__stepneeds') as HTMLDetailsElement
    expect(fold.open).toBe(false)
    expect(fold.querySelector('summary')!.textContent).toBe(`${c.stepNeeds}${c.owned(0, 2)}`)
    expect(fold.querySelector('img')!.getAttribute('src')).toMatch(/^https?:/)
    await act(async () => ownBox('Ganzúa').click())
    expect(pageBox('Ganzúa').checked).toBe(true)
    expect(ownBox('Ganzúa').checked).toBe(true)
    expect(fold.querySelector('summary small')!.textContent).toBe(c.owned(1, 2))

    // Marcarla en la página también llega a la ventana.
    await act(async () => pageBox('Hierro').click())
    await vi.waitFor(() => expect(ownBox('Hierro').checked).toBe(true))
  })

  it('lo gastado (el paso ya hecho) no se cambia desde la ventana', async () => {
    // Como lo pinta progress-ui.ts: gastado es conseguido y apagado.
    pageBox('Ganzúa').checked = true
    pageBox('Ganzúa').disabled = true
    pageBox('Ganzúa').closest('.ck-need')!.toggleAttribute('data-owned', true)
    await open()
    expect(ownBox('Ganzúa').disabled).toBe(true)
    expect(ownBox('Hierro').disabled).toBe(false)
  })

  it('un paso que no pide nada no enseña Necesitarás', async () => {
    document.querySelector('.ck-row[data-n="1"]')!.setAttribute('data-done', '')
    for (const row of document.querySelectorAll('.ck-need')) row.remove()
    await open()
    expect(inWindow('.ovm__stepneeds')).toBeNull()
  })

  it('cada misión trae el Necesitarás de su guía, antes de sus pasos', async () => {
    await open()
    await vi.waitFor(() =>
      expect(inWindow('.ovm__needs')!.textContent).toBe(
        `${c.questNeeds}1 × Combate de sangre-fria`,
      ),
    )
    expect(
      inWindow('.ovm__needs')!.compareDocumentPosition(inWindow('.ovg')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('con «Quedarme», «Hecha» marca y no se mueve; la última completa el paso y tampoco', async () => {
    localStorage.setItem('ta-encima-ajustes', '{"after":"stay"}')
    for (const id of [12, 13]) pageQuest(id).dataset.state = 'done'
    await open()
    await act(async () => main().click())
    expect(pageQuest(11).dataset.state).toBe('done')
    await new Promise((resolve) => setTimeout(resolve, 450))
    expect(title()).toBe('Sangre fría')
    await act(async () => pip.querySelectorAll<HTMLElement>('.ovm__dots button')[3]!.click())
    await act(async () => main().click())
    await vi.waitFor(() =>
      expect(inWindow('.toast[data-visible]')!.textContent).toBe(c.stepDoneStay(1)),
    )
    expect(document.querySelector('[data-complete="1"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(title()).toBe('El último hierro')
  })

  it('sus ajustes traen uno más: qué pasa al marcar «Hecha»', async () => {
    await open()
    await act(async () => inWindow(`button[aria-label="${o.open}"]`)!.click())
    expect(inWindow('.ovset')!.textContent).toContain(o.after)
    expect(inWindow('.ovset')!.textContent).toContain(o.afterOptions.stay)
  })

  it('con los ajustes abiertos, lo que tapan no responde', async () => {
    await open()
    const under = () => [...inWindow('.ov')!.children].filter((one) => !one.matches('.ovset'))
    expect(under().filter((one) => one.hasAttribute('inert'))).toEqual([])
    await act(async () => inWindow(`button[aria-label="${o.open}"]`)!.click())
    expect(under().filter((one) => !one.hasAttribute('inert'))).toEqual([])
    await act(async () => inWindow(`button[aria-label="${o.close}"]`)!.click())
    expect(under().filter((one) => one.hasAttribute('inert'))).toEqual([])
  })

  // ---------- El buscador: otra guía encima de la checklist (encima-buscar) ----------
  /** Abre el buscador y elige la primera guía de «ratas», que llega de la web. */
  async function searchRats() {
    resetEntries()
    const index = {
      guides: [
        ['Verdaderas ratas', 'verdaderas-ratas', 'Bibliotecas', 35],
        ['Un gato encerrado', 'un-gato-encerrado', null, 20],
      ],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url === '/api/search/guides'
          ? Response.json(index)
          : (fetchMock as (url: string) => Promise<Response>)(url),
      ),
    )
    await act(async () => inWindow(`button[aria-label="${f.open}"]`)!.click())
    expect(inWindow('.ovs__hint')!.textContent).toBe(f.checklistHint)
    const input = inWindow('.ovs input') as HTMLInputElement
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      set.call(input, 'ratas')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await vi.waitFor(() => expect(inWindow('.ovs [role="option"]')).not.toBeNull())
    await act(async () => inWindow('.ovs [role="option"]')!.click())
    await vi.waitFor(() =>
      expect(inWindow('.ovd .ov__title')?.textContent).toBe('Verdaderas ratas'),
    )
  }

  it('la lupa abre otra guía encima; la checklist espera debajo, donde estaba', async () => {
    await open()
    const before = { quest: title(), where: inWindow('.ov__where')!.textContent }
    await searchRats()
    expect(inWindow('.ovd .ov__text')!.textContent).toContain('verdaderas-ratas: habla con Oto.')
    // Las flechas mueven la guía de encima, no la checklist.
    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    expect(inWindow('.ovd .ov__where')!.textContent).toBe(s.step(2, 2))
    expect(title()).toBe(before.quest)
    // Lo de la checklist, debajo, no se alcanza con el teclado.
    expect(inWindow('.ovm__nav, .ov__nav')!.hasAttribute('inert')).toBe(true)

    expect(inWindow('.ov__return')!.textContent).toBe(f.returnTo)
    await act(async () => inWindow('.ov__return')!.click())
    await vi.waitFor(() => expect(inWindow('.ovd')).toBeNull())
    expect(title()).toBe(before.quest)
    expect(inWindow('.ov__where')!.textContent).toBe(before.where)
  })

  it('con dos guías buscadas, ninguna es «La de la página»: la página es la checklist', async () => {
    await open()
    await searchRats()
    const detour = (selector: string) => inWindow(`.ovd ${selector}`)!
    await act(async () => detour(`button[aria-label="${f.open}"]`).click())
    const input = detour('.ovs input') as HTMLInputElement
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      set.call(input, 'gato')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => detour('.ovs [role="option"]').click())
    await vi.waitFor(() => expect(detour('.ov__title').textContent).toBe('Un gato encerrado'))

    await act(async () => detour(`button[aria-label="${f.open}"]`).click())
    const rows = [...pip.querySelectorAll('.ovd .ovs [role="option"]')]
    expect(rows.map((row) => row.textContent)).toEqual([
      `Un gato encerrado${f.current}`,
      'Verdaderas ratas',
    ])
  })

  it('«Anterior» en el primer paso de la guía buscada también vuelve a la checklist', async () => {
    await open()
    const before = title()
    await searchRats()
    await act(async () => inWindow('.ovd .ov__prev')!.click())
    expect(inWindow('.ovd')).toBeNull()
    expect(title()).toBe(before)
  })

  it('«Minimizar» deja solo la cabecera, con el paso de la checklist', async () => {
    const resizeTo = vi.fn((width: number, height: number) => {
      Object.assign(fakeWin, { outerWidth: width, innerHeight: height - 30, outerHeight: height })
      listeners.get('resize')?.()
    })
    Object.assign(fakeWin, { outerWidth: 320, innerHeight: 440, outerHeight: 470, resizeTo })
    await open()
    const where = inWindow('.ov__where')!.textContent
    await act(async () => inWindow(`button[aria-label="${s.minimize}"]`)!.click())
    expect(inWindow('.ov')!.dataset.min).toBe('')
    expect(inWindow('.ov__where')!.textContent).toBe(where)
    await act(async () => inWindow(`button[aria-label="${s.restore}"]`)!.click())
    expect(resizeTo).toHaveBeenLastCalledWith(320, 470)
    expect(inWindow('.ov')!.dataset.min).toBeUndefined()
  })

  it('una hecha se puede desmarcar, y se queda en ella', async () => {
    pageQuest(11).dataset.state = 'done'
    pageQuest(11).querySelector('[data-q-hit]')!.setAttribute('aria-pressed', 'true')
    await open()
    await act(async () => pip.querySelectorAll<HTMLElement>('.ovm__dots button')[0]!.click())
    expect(main().textContent).toBe(c.undo)
    await act(async () => main().click())
    expect(pageQuest(11).dataset.state).toBe('todo')
    expect(title()).toBe('Sangre fría')
    expect(main().textContent).toBe(c.markDone)
  })

  it('una con candado no se marca: dice por qué', async () => {
    lockQuest(pageQuest(11), 'Hecha en el paso 9')
    await open()
    await act(async () => pip.querySelectorAll<HTMLElement>('.ovm__dots button')[0]!.click())
    expect(title()).toBe('Sangre fría')
    expect(main().disabled).toBe(true)
    expect(inWindow('.ovm__lock')!.textContent).toBe('Hecha en el paso 9')
  })

  it('una a medias con candado deja seguir: su botón no la marca, solo pasa a la siguiente', async () => {
    lockQuest(pageQuest(13), 'Hecha en el paso 9')
    await open()
    await act(async () => pip.querySelectorAll<HTMLElement>('.ovm__dots button')[2]!.click())
    expect(title()).toBe('A medias')
    expect(main().disabled).toBe(false)
    await act(async () => main().click())
    expect(title()).toBe('El último hierro')
  })

  it('si la página no la marca (un personaje de solo lectura), lo dice y no avanza', async () => {
    stopIsland()
    stopIsland = fakeIsland({ readOnly: true })
    await open()
    await act(async () => main().click())
    expect(inWindow('.toast[data-visible]')!.textContent).toBe(c.notMarked)
    expect(title()).toBe('Sangre fría')
  })

  describe('con los demás pasos sin cargar', () => {
    let asked: number[]
    const onAsk = (event: Event) => {
      const n = (event as CustomEvent<number>).detail
      asked.push(n)
      document.querySelector<HTMLElement>(`.ck-row[data-n="${n}"]`)!.dataset.ckLoad = 'loading'
    }
    const rowOf = (n: number) => document.querySelector<HTMLElement>(`.ck-row[data-n="${n}"]`)!
    /** El paso llega a la página, como lo coloca step-loader.ts. */
    const arrive = (n: number, prepare?: (article: HTMLElement) => void) =>
      act(async () => {
        const box = document.createElement('div')
        box.innerHTML = stepHtml(steps[n - 1]!)
        wake(box)
        const article = box.firstElementChild as HTMLElement
        prepare?.(article)
        document.body.append(article)
        delete rowOf(n).dataset.ckLoad
      })
    const press = (key: string) =>
      act(async () => {
        pip.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      })

    beforeEach(() => {
      asked = []
      stopIsland()
      document.body.innerHTML = pageHtml([1])
      document.body.append(host)
      stopIsland = fakeIsland()
      document.addEventListener(STEP_REQUEST, onAsk)
    })
    afterEach(() => document.removeEventListener(STEP_REQUEST, onAsk))

    it('pide ya el siguiente al que se ve, para pasar sin esperar', async () => {
      await open()
      expect(title()).toBe('Sangre fría')
      expect(asked).toEqual([2])
    })

    it('al pasar a uno que no está, lo dice, y al llegar abre su primera misión pendiente', async () => {
      await open()
      for (let i = 0; i < 4; i++) await press('ArrowRight')
      expect(inWindow('.ov__where')!.textContent).toBe(c.where(2, 3))
      expect(inWindow('.ovm__step summary')!.textContent).toContain('Segundo paso')
      expect(inWindow('[role="status"].ovm__wait')!.textContent).toBe(c.stepLoading)
      expect(main().disabled).toBe(true)
      expect(inWindow('.ovm__none')).toBeNull()
      await arrive(2)
      await vi.waitFor(() => expect(title()).toBe('La forja'))
      expect(inWindow('.ovm__step')!.textContent).toContain('Habla con el rey del paso 2.')
      expect(main().disabled).toBe(false)
      expect(here()).toEqual({ rows: ['2'], quests: ['21'] })
      expect(asked).toEqual([2, 3])
    })

    it('hacia atrás, abre la última misión del paso que llega', async () => {
      document.querySelector('.ck-row[data-n="2"]')!.setAttribute('aria-current', 'true')
      document.querySelector('.ck-step[data-step="1"]')!.remove()
      await open()
      await arrive(2)
      await vi.waitFor(() => expect(title()).toBe('La forja'))
      await press('ArrowLeft')
      expect(asked).toContain(1)
      await arrive(1)
      await vi.waitFor(() => expect(title()).toBe('El último hierro'))
    })

    it('si no llega, lo dice con «Reintentar»', async () => {
      await open()
      for (let i = 0; i < 4; i++) await press('ArrowRight')
      await act(async () => void (rowOf(2).dataset.ckLoad = 'error'))
      await vi.waitFor(() =>
        expect(inWindow('[role="alert"].ovm__wait')!.textContent).toContain(c.stepFailed),
      )
      asked = []
      await act(async () => inWindow('.ovm__retry')!.click())
      expect(asked).toEqual([2])
      await vi.waitFor(() => expect(inWindow('[role="alert"].ovm__wait')).toBeNull())
    })

    it('si la checklist cambió con la página abierta, «Reintentar» recarga la página en ese paso', async () => {
      const reload = vi.spyOn(location, 'reload').mockImplementation(() => {})
      await open()
      for (let i = 0; i < 4; i++) await press('ArrowRight')
      await act(async () => void (rowOf(2).dataset.ckLoad = 'stale'))
      await vi.waitFor(() =>
        expect(inWindow('[role="alert"].ovm__wait')!.textContent).toBe(c.stepFailed + c.retry),
      )
      asked = []
      await act(async () => inWindow('.ovm__retry')!.click())
      // Volver a pedirlo fallaría siempre igual, y la ventana no sobrevive a la recarga.
      expect(asked).toEqual([])
      expect(location.hash).toBe('#paso-2')
      expect(fakeWin.close).toHaveBeenCalled()
      expect(reload).toHaveBeenCalledTimes(1)
      history.replaceState(null, '', location.pathname)
    })

    it('si falló al pedirlo por adelantado, al llegar a él se vuelve a pedir', async () => {
      await open()
      await act(async () => void (rowOf(2).dataset.ckLoad = 'error'))
      asked = []
      for (let i = 0; i < 4; i++) await press('ArrowRight')
      expect(asked).toEqual([2])
      expect(inWindow('[role="status"].ovm__wait')!.textContent).toBe(c.stepLoading)
    })

    it('si ya se sabe que cambió con la página abierta, al llegar a él no se vuelve a pedir', async () => {
      await open()
      await act(async () => void (rowOf(2).dataset.ckLoad = 'stale'))
      asked = []
      for (let i = 0; i < 4; i++) await press('ArrowRight')
      expect(asked).toEqual([])
      expect(inWindow('[role="alert"].ovm__wait')!.textContent).toBe(c.stepFailed + c.retry)
    })

    it('sin nadie en la página que lo pida, no se queda esperando', async () => {
      document.removeEventListener(STEP_REQUEST, onAsk)
      await open()
      for (let i = 0; i < 4; i++) await press('ArrowRight')
      await vi.waitFor(() =>
        expect(inWindow('[role="alert"].ovm__wait')!.textContent).toContain(c.stepFailed),
      )
    })
  })

  it('al cerrarla se quitan las marcas de la página', async () => {
    await open()
    await act(async () => listeners.get('pagehide')!())
    expect(here()).toEqual({ rows: [], quests: [] })
    expect(button().dataset.open).toBeUndefined()
  })

  it('sin Picture-in-Picture, la ventana aparte avisa que no se queda encima', async () => {
    vi.spyOn(window, 'open').mockReturnValue(fakeWin)
    await act(async () => root.render(<ChecklistOverlay title="Dofus Nebuloso" />))
    await act(async () => button().click())
    expect(inWindow('.ov__warn')!.textContent).toBe(s.notOnTop)
  })
})
