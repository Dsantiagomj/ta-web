// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { DofusArrival, DofusBackdrop } from '@/components/dofus/DofusArrival'
import { DofusBar } from '@/components/dofus/DofusEnd'
import { DofusPath } from '@/components/dofus/DofusPath'
import { GuideSteps } from '@/components/game/GuideBody'
import { overlayButtonStrings as b } from '@/components/game/overlay/button-strings'
import { dofusOverlayStrings as d } from '@/components/game/overlay/dofus-strings'
import { nextQuest, readDofus } from '@/components/game/overlay/read-dofus'
import { setSetting } from '@/components/game/overlay/settings'
import {
  checklistOverlayStrings as c,
  overlayStrings as s,
} from '@/components/game/overlay/strings'
import { AccountButton } from '@/components/site/AccountButton'
import type { DofusGuideView } from '@/lib/dofus-guides/page'
import type { GuideStep } from '@/lib/guides/page'

// «Encima del juego» en la guía de un Dofus (DESIGN.md, Game overlay: Dofus): el camino en la ventana
// pequeña, misión a misión, sobre el marcado real de la guía. La isla que marca (path-progress.ts) es
// un doble.

vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn() }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
vi.mock('@/components/game/resume-island', () => ({ startResume: vi.fn() }))
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
vi.mock('@/components/dofus/path-progress', () => ({ startPathProgress: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const quest = (id: number, title: string, more: object = {}) => ({
  id: `m${id}`,
  kind: 'quest',
  title,
  level: 20,
  href: `/mision-${id}`,
  questIds: [id],
  giver: { src: `/npc-${id}.webp`, width: 80, height: 80 },
  ...more,
})
const stop = (id: string, name: string | undefined, quests: object[]) => ({
  id,
  ...(name && { name }),
  quests,
  lead: [],
  notes: [],
})

const LINKS = [
  { text: 'Cuatro', href: '/mision-4' },
  { text: ' y ' },
  { text: 'Cinco', href: '/mision-5' },
]

/** Dos paradas: cuatro misiones y un enlace suelto, que no es una misión. */
const STOPS = [
  stop('p1', 'Incarnam', [quest(1, 'Uno'), quest(2, 'Dos', { questIds: [], href: undefined })]),
  stop('p2', 'Astrub', [
    { id: 'm9', kind: 'link', title: 'Suelto', href: '/suelto' },
    quest(3, 'Tres'),
    quest(4, 'Cuatro y Cinco', { href: undefined, links: LINKS }),
  ]),
]
const viewOf = (stops: object[], needs = true) =>
  ({
    title: 'Dofus Plateado',
    breadcrumb: { parents: [{ name: 'Guías de Dofus', href: '/guias-dofus' }], jsonLd: {} },
    egg: { src: '/huevo.webp', width: 10, height: 10 },
    prerequisites: [],
    ...(needs && {
      needs: {
        title: 'Necesitarás',
        groups: [
          {
            name: 'Recursos',
            parts: [
              { rows: [{ kind: 'item', quantity: 3, item: { name: 'Hierro', icon: null } }] },
            ],
          },
        ],
      },
    }),
    stops,
    bar: [
      { id: 'p1', label: 'Incarnam' },
      { id: 'p2', label: 'Astrub' },
    ],
    body: { intro: [], steps: [], outro: [] },
  }) as unknown as DofusGuideView

const page = (view: DofusGuideView) =>
  renderToStaticMarkup(
    <main className="dguide">
      <DofusBackdrop egg={view.egg} />
      <DofusArrival view={view} overlay={{ slug: 'dofus-plateado' }} />
      <DofusPath view={view} scenes={[]} />
      <DofusBar view={view} />
    </main>,
  )

/** La guía de una misión, como la sirve la web: quien la da y sus pasos. */
const guidePage = (path: string) => {
  const step = {
    key: 'p1',
    blocks: [
      {
        kind: 'richText',
        key: 't1',
        content: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                version: 1,
                children: [{ type: 'text', version: 1, text: `Pasos de ${path}` }],
              },
            ],
          },
        },
      },
    ],
  } as unknown as GuideStep
  return `<!doctype html><html><body><p class="qhead__start">Empieza con <strong>Oto</strong> <button data-copy="/travel 4,-2">[4,-2]</button></p>${renderToStaticMarkup(<GuideSteps steps={path === '/mision-5' ? [] : [step]} />)}</body></html>`
}

/** Lo que hace path-progress.ts: una marca por misión, que cambia su fila. */
function fakeMarks({ readOnly = false } = {}) {
  for (const row of document.querySelectorAll<HTMLElement>('.dquest[data-q]')) {
    const check = document.createElement('button')
    check.className = 'dquest__ck'
    check.addEventListener('click', () => {
      if (!readOnly) row.toggleAttribute('data-done')
    })
    row.append(check)
  }
}

let root: Root
let pip: { doc: Document; win: Window & { leave: () => void } } | null

function stubWindow() {
  pip = null
  vi.stubGlobal('documentPictureInPicture', {
    requestWindow: vi.fn(() => {
      const doc = document.implementation.createHTMLDocument('')
      const target = new EventTarget()
      const win = Object.assign(target, {
        document: doc,
        closed: false,
        focus: vi.fn(),
        close: vi.fn(),
        innerHeight: 440,
        outerHeight: 440,
        outerWidth: 320,
        resizeTo: vi.fn(),
        leave: () => target.dispatchEvent(new Event('pagehide')),
      }) as unknown as Window & { leave: () => void }
      Object.defineProperty(doc, 'defaultView', { value: win })
      pip = { doc, win }
      return Promise.resolve(win)
    }),
  })
}

const member = (plan: 'free' | 'premium' | 'lapsed') => ({
  signedIn: true as const,
  name: 'Mariana',
  email: 'mariana@ejemplo.test',
  avatar: null,
  premium: plan === 'premium',
  plan,
  profiles: [],
})

async function mount(plan: 'free' | 'premium' | 'lapsed' = 'premium') {
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<AccountButton member={member(plan)} />))
  await act(async () => {})
  await act(async () => {})
}

const big = () => document.querySelector<HTMLButtonElement>('[data-overlay-dofus] button')!
const small = () => document.querySelector<HTMLButtonElement>('[data-overlay-bar] button')!
const inWindow = (selector: string) => pip?.doc.querySelector<HTMLElement>(selector) ?? null
const text = (selector: string) => inWindow(selector)?.textContent?.trim()
const main = () => inWindow('.ovm__main') as HTMLButtonElement
const press = (node: HTMLElement) =>
  act(async () => {
    node.click()
    await new Promise((done) => setTimeout(done, 0))
  })
const rest = () => act(async () => void (await new Promise((done) => setTimeout(done, 400))))

async function openWindow() {
  await mount()
  await vi.waitFor(() => expect(big()).not.toBeNull())
  await press(big())
  await vi.waitFor(() => expect(text('.ovm__t')).toBeTruthy())
}

// En la web bajan con Premium y al acercarse al botón, antes del clic.
beforeAll(async () => {
  await import('@/components/game/overlay/OverlayPortal')
  await import('@/components/game/overlay/DofusWindow')
})

beforeEach(() => {
  localStorage.clear()
  stubWindow()
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const { pathname } = new URL(url, location.origin)
      return Promise.resolve(
        new Response(pathname.startsWith('/mision-') ? guidePage(pathname) : '{}'),
      )
    }),
  )
  document.body.innerHTML = page(viewOf(STOPS))
})
afterEach(async () => {
  await act(async () => root?.unmount())
  setSetting('after', 'next')
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('los huecos de la guía', () => {
  it('van vacíos: uno en la llegada y otro en la barra', () => {
    const html = page(viewOf(STOPS))
    expect(html).toMatch(/<div[^>]*data-overlay-dofus="dofus-plateado"[^>]*><\/div>/)
    expect(html).toMatch(/<span[^>]*data-overlay-bar[^>]*><\/span>/)
    expect(html).not.toContain('Encima del juego')
  })

  it('un camino sin misiones no los lleva', () => {
    const html = page(viewOf([stop('p1', 'Texto', [])]))
    expect(html).not.toContain('data-overlay-dofus')
    expect(html).not.toContain('data-overlay-bar')
  })
})

describe('quién recibe el botón', () => {
  it('Premium, en la llegada y en la barra', async () => {
    await mount()
    await vi.waitFor(() => expect(big()).not.toBeNull())
    expect(big().getAttribute('aria-label')).toBe(b.openDofus)
    expect(big().textContent).toContain('Encima del juego')
    expect(small().getAttribute('aria-label')).toBe(b.openDofus)
  })

  it('con cuenta gratis o Premium terminado, nadie', async () => {
    await mount('free')
    expect(big()).toBeNull()
    await act(async () => root.unmount())
    await mount('lapsed')
    expect(big()).toBeNull()
  })

  it('su dibujo enseña a quien da la misión que toca', async () => {
    fakeMarks()
    await mount()
    await vi.waitFor(() => expect(big()).not.toBeNull())
    const figure = () => big().querySelector('.enc-scene__who')?.getAttribute('src')
    expect(figure()).toContain('/npc-1.webp')
    await act(async () => {
      document.getElementById('m1')!.toggleAttribute('data-done', true)
      await new Promise((done) => setTimeout(done, 0))
    })
    expect(figure()).toContain('/npc-2.webp')
  })
})

describe('lo que la ventana lee de la guía', () => {
  it('las misiones en orden, con su parada, sus guías y si se marcan; sin los enlaces sueltos', () => {
    fakeMarks()
    document.getElementById('m3')!.toggleAttribute('data-done', true)
    const { quests, stops, needs } = readDofus(document)
    expect(stops).toEqual(['Incarnam', 'Astrub'])
    expect(quests.map(({ id, stop, marks, done }) => [id, stop, marks, done])).toEqual([
      ['m1', 0, true, false],
      ['m2', 0, false, false],
      ['m3', 1, true, true],
      ['m4', 1, true, false],
    ])
    expect(quests[0]).toMatchObject({ name: 'Uno', facts: 'Nivel 20' })
    expect(quests[1]!.guides).toEqual([])
    expect(quests[3]!.guides.map(({ name, href }) => [name, new URL(href).pathname])).toEqual([
      ['Cuatro', '/mision-4'],
      ['Cinco', '/mision-5'],
    ])
    expect(needs).toHaveLength(1)
    expect(needs[0]).toContain('Hierro')
  })

  it('sigue con la próxima sin hacer, aunque no se marque; al final, vuelve a la que quedó', () => {
    const of = (...states: [boolean, boolean][]) =>
      states.map(([marks, done]) => ({ marks, done })) as Parameters<typeof nextQuest>[0]
    expect(nextQuest(of([true, true], [false, false], [true, false]), 0)).toBe(1)
    expect(nextQuest(of([true, true], [true, true], [true, false]), 0)).toBe(2)
    expect(nextQuest(of([true, false], [true, true], [true, true]), 1)).toBe(0)
    expect(nextQuest(of([true, true], [false, false], [true, true]), 2)).toBe(-1)
  })
})

describe('la ventana', () => {
  beforeEach(() => fakeMarks())

  it('abre en la primera sin hacer, con su logro, sus puntos y su guía', async () => {
    document.getElementById('m1')!.toggleAttribute('data-done', true)
    document.getElementById('m2')!.toggleAttribute('data-done', true)
    await openWindow()
    expect(text('.ov__title')).toBe('Dofus Plateado')
    expect(text('.ov__where')).toBe('Misión 3 de 4')
    expect(text('.ovm__goal')).toBe('Astrub')
    expect(text('.ovm__t')).toBe('Tres')
    expect(text('.ovm__k')).toBe('Misión 1 de 2 · Nivel 20')
    expect(pip!.doc.querySelectorAll('.ovm__dot')).toHaveLength(2)
    await vi.waitFor(() => expect(text('.ovg')).toContain('Pasos de /mision-3'))
    // Quien la da y sus coordenadas salen de su guía, y se copian.
    expect(text('.ovm__by')).toBe('Empieza con Oto [4,-2]')
    expect(inWindow('.ovm__by [data-copy]')).not.toBeNull()
    expect(text('.ov__needs summary')).toBe(d.needs)
    expect(inWindow('.ov__needs')?.textContent).toContain('Hierro')
  })

  it('dice en la página dónde está la ventana, y lo quita al cerrarla', async () => {
    await openWindow()
    expect(document.querySelector('#m1 [data-overlay-here]')).not.toBeNull()
    expect(big().textContent).toContain(d.openAt(1, 4))
    expect(big().hasAttribute('data-open')).toBe(true)
    await act(async () => pip!.win.leave())
    expect(document.querySelector('[data-overlay-here]')).toBeNull()
    expect(big().textContent).not.toContain(d.openAt(1, 4))
  })

  it('«Hecha» marca en la página y pasa a la siguiente; al cambiar de logro lo dice', async () => {
    await openWindow()
    await press(main())
    expect(document.getElementById('m1')!.hasAttribute('data-done')).toBe(true)
    await rest()
    expect(text('.ovm__t')).toBe('Dos')
    // La que no se marca pasa sin marcar.
    expect(main().textContent).toBe(c.nextQuest)
    await press(main())
    expect(text('.ovm__t')).toBe('Tres')
    expect(pip!.doc.body.textContent).toContain(d.nowStop('Astrub'))
  })

  it('con la última hecha, lo celebra y se queda; se puede deshacer', async () => {
    for (const id of ['m1', 'm3']) document.getElementById(id)!.toggleAttribute('data-done', true)
    await openWindow()
    // Abre en la primera que se marca y falta, no en la que solo se lee.
    expect(text('.ovm__t')).toBe('Cuatro y Cinco')
    await press(main())
    await rest()
    expect(text('.ovm__t')).toBe('Cuatro y Cinco')
    expect(pip!.doc.body.textContent).toContain(d.allDone('Dofus Plateado'))
    expect(main().textContent).toBe(c.undo)
    await press(main())
    expect(document.getElementById('m4')!.hasAttribute('data-done')).toBe(false)
  })

  it('con «Quedarme», marca y no se mueve', async () => {
    setSetting('after', 'stay')
    await openWindow()
    await press(main())
    await rest()
    expect(text('.ovm__t')).toBe('Uno')
    expect(main().textContent).toBe(c.undo)
  })

  it('una fila de varias guías las trae todas, y la que no va por pasos se abre en la web', async () => {
    document.getElementById('m1')!.toggleAttribute('data-done', true)
    document.getElementById('m3')!.toggleAttribute('data-done', true)
    await openWindow()
    await vi.waitFor(() => expect(text('.ovg')).toContain('Pasos de /mision-4'))
    const names = [...pip!.doc.querySelectorAll('.ovm__gk')].map((node) => node.textContent)
    expect(names).toEqual(['Cuatro · abrir en la web', 'Cinco · abrir en la web'])
    await vi.waitFor(() => expect(pip!.doc.body.textContent).toContain(s.noSteps))
  })

  it('las flechas y los puntos cambian de misión sin marcar', async () => {
    await openWindow()
    expect((inWindow(`[aria-label="${c.prevQuest}"]`) as HTMLButtonElement).disabled).toBe(true)
    await press(inWindow(`[aria-label="${c.nextQuestLabel}"]`)!)
    expect(text('.ovm__t')).toBe('Dos')
    expect(text('.ovm__wait')).toBe(c.noGuide)
    await press(pip!.doc.querySelectorAll<HTMLElement>('.ovm__dot')[0]!)
    expect(text('.ovm__t')).toBe('Uno')
    expect(document.querySelector('.dquest[data-done]')).toBeNull()
  })

  it('con un camino de una sola parada sin nombre no repite la cuenta ni inventa un logro', async () => {
    document.body.innerHTML = page(
      viewOf([stop('p1', undefined, [quest(1, 'Uno'), quest(3, 'Tres')])], false),
    )
    fakeMarks()
    await openWindow()
    expect(inWindow('.ovm__goal')).toBeNull()
    expect(text('.ovm__k')).toBe('Nivel 20')
    expect(inWindow('.ovm__stepneeds')).toBeNull()
  })
})

describe('si la página no marca', () => {
  it('un personaje de solo lectura: lo dice y no avanza', async () => {
    fakeMarks({ readOnly: true })
    await openWindow()
    await press(main())
    expect(pip!.doc.body.textContent).toContain(s.notMarked)
    expect(text('.ovm__t')).toBe('Uno')
  })
})
