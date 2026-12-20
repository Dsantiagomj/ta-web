import { describe, expect, it } from 'vitest'

import { POSTER_PROGRESS_TAGS, posterProgressResponse } from '@/endpoints/checklist-poster-progress'
import type { ChecklistEntry } from '@/lib/checklists/list'
import { withCardData, type PosterProgressModel } from '@/lib/checklists/poster-progress'
import { POSTER_PROGRESS_URL } from '@/lib/checklists/poster-progress-url'
import { dataTag } from '@/lib/site/doc-tag'

// GET /api/checklists/poster-progress: lo que pide el motor del porcentaje de cada cartel del
// índice. Solo lo pide quien tiene progreso guardado; va en caché del navegador, y lo comprime
// Next.

const models: PosterProgressModel[] = [{ kind: 'souls', slug: 'lista-ocre', souls: [1, 2] }]

describe('posterProgressResponse', () => {
  it('va en caché pública cinco minutos', () => {
    const response = posterProgressResponse(models)
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=300, stale-while-revalidate=3600',
    )
  })

  it('es JSON, sin comprimir a mano', async () => {
    const response = posterProgressResponse(models)
    expect(response.headers.get('Content-Type')).toBe('application/json')
    expect(response.headers.get('Content-Encoding')).toBeNull()
    expect(await response.json()).toEqual(models)
  })

  it('la isla lo pide en /api/checklists/poster-progress', () => {
    expect(POSTER_PROGRESS_URL).toBe('/api/checklists/poster-progress')
  })

  it('caduca con los datos de las checklists: los niveles de sus misiones salen de las guías', () => {
    // Un cambio de requisitos de una guía caduca data:checklists, no la lista de checklists.
    expect(POSTER_PROGRESS_TAGS).toContain(dataTag('checklists'))
  })
})

describe('withCardData', () => {
  const egg = (src: string) => ({ src, width: 128, height: 128 })
  const entry = (slug: string, extra: Partial<ChecklistEntry> = {}): ChecklistEntry => ({
    name: slug,
    slug,
    state: 'published',
    ...extra,
  })
  const steps = (slug: string): PosterProgressModel => ({
    kind: 'steps',
    slug,
    id: 1,
    steps: [],
    weights: [],
    objectives: {},
    prereqs: {},
    anyOf: [],
    completedBy: [],
  })

  it('cada modelo lleva el huevo de su checklist; la del rush, el primero de su corona', () => {
    const out = withCardData(
      [steps('nebuloso'), steps('rush'), steps('sin-huevo'), ...models],
      [
        entry('nebuloso', { egg: egg('/n.webp') }),
        entry('rush', { crown: [{ egg: egg('/a.webp') }, { egg: egg('/b.webp') }] }),
        entry('sin-huevo'),
      ],
    )
    expect(out.map((model) => [model.slug, model.egg])).toEqual([
      ['nebuloso', '/n.webp'],
      ['rush', '/a.webp'],
      ['sin-huevo', undefined],
      ['lista-ocre', undefined],
    ])
    expect('egg' in out[2]!).toBe(false)
  })

  it('cada modelo lleva el nombre de su checklist, el del menú (UX-14)', () => {
    const out = withCardData(
      [steps('checklist-nebuloso'), ...models],
      [entry('checklist-nebuloso', { name: 'Dofus Nebuloso' })],
    )
    expect(out.map((model) => [model.slug, model.name])).toEqual([
      ['checklist-nebuloso', 'Dofus Nebuloso'],
      ['lista-ocre', undefined],
    ])
  })
})
