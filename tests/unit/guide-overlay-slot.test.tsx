// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { GuideSteps } from '@/components/game/GuideBody'
import { QuestHeader } from '@/components/game/QuestHeader'
import { readGuide } from '@/components/game/overlay/read-guide'
import { AccountButton } from '@/components/site/AccountButton'
import type { QuestHeaderData } from '@/lib/guides/page'

// «Encima del juego» en la guía completa (guia-propuesta-d, S3): la página ISR solo pinta un
// hueco; el botón de la cuenta lo llena con Premium. Sin cuenta, gratis o con el Premium
// terminado no hay botón. La ventana lee los pasos de la propia guía completa.
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn() }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
vi.mock('@/components/game/resume-island', () => ({ startResume: vi.fn() }))
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
// «Guardar» comparte la fila: sin fingirlo, su `import()` podía llegar con la prueba ya terminada.
vi.mock('@/components/offline/SaveGuide', () => ({ SaveGuidePortal: () => null }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const OVERLAY = 'Abrir la guía en una ventana pequeña encima del juego'

const data: QuestHeaderData = {
  meta: { zone: 'Astrub', level: 20, achievement: { position: 1, total: 2 } },
  prerequisites: [],
  needs: { items: [], notes: [] },
  rewards: { items: [], notes: [] },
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

describe('el hueco de «Encima del juego» en la cabecera', () => {
  it('la cabecera lo pinta vacío, con la guía a la que pertenece', () => {
    const markup = renderToStaticMarkup(
      <QuestHeader
        title="Un hierro"
        data={data}
        save={{ id: 7 }}
        overlay={{ slug: 'un-hierro' }}
      />,
    )
    expect(markup).toMatch(/<span[^>]*data-overlay-guide="un-hierro"[^>]*><\/span>/)
    expect(markup).not.toContain('Encima del juego')
  })

  it('sin guía que abrir, no hay hueco', () => {
    const markup = renderToStaticMarkup(<QuestHeader title="Un hierro" data={data} />)
    expect(markup).not.toContain('data-overlay-guide')
  })
})

describe('el hueco del tablero (C1) en la cabecera', () => {
  it('va vacío, con el slug de la guía, y solo si se pide', () => {
    const header = (board?: { slug: string }) =>
      renderToStaticMarkup(
        <QuestHeader title="Un hierro" data={data} save={{ id: 7 }} board={board} />,
      )
    expect(header({ slug: 'un-hierro' })).toMatch(
      /<span[^>]*data-board-guide="un-hierro"[^>]*><\/span>/,
    )
    expect(header({ slug: 'un-hierro' })).not.toContain('Buscar gente')
    expect(header()).not.toContain('data-board-guide')
  })
})

describe('quién recibe el botón', () => {
  // En frío, su primer `import()` podía tardar más que lo que espera la prueba.
  beforeAll(() => import('@/components/game/overlay/OverlayPortal'))

  let root: Root
  beforeEach(() => {
    document.body.innerHTML = renderToStaticMarkup(
      <QuestHeader
        title="Un hierro"
        data={data}
        save={{ id: 7 }}
        overlay={{ slug: 'un-hierro' }}
      />,
    )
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
    const slot = document.querySelector('[data-overlay-guide]')!
    // El trozo baja con import(): se espera a que llegue.
    await vi.waitFor(() =>
      expect(slot.querySelector(`button[aria-label="${OVERLAY}"]`)).not.toBeNull(),
    )
  })

  it('con cuenta gratis o Premium terminado, no', async () => {
    await mount('free')
    expect(document.querySelector(`button[aria-label="${OVERLAY}"]`)).toBeNull()
    await act(async () => root.unmount())
    await mount('lapsed')
    expect(document.querySelector(`button[aria-label="${OVERLAY}"]`)).toBeNull()
  })
})

describe('la ventana lee la guía completa', () => {
  it('los pasos y sus capturas salen igual que en la compacta', () => {
    document.body.innerHTML = renderToStaticMarkup(
      <GuideSteps
        steps={
          [
            {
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
                          children: [{ type: 'text', version: 1, text: 'Habla con Oto.' }],
                        },
                      ],
                    },
                  },
                },
              ],
            },
          ] as never
        }
      />,
    )
    const guide = readGuide(document)
    expect(guide.steps).toHaveLength(1)
    expect(guide.steps[0]!.html).toContain('Habla con Oto.')
  })
})
