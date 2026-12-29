import { describe, expect, it } from 'vitest'

import { checklistRoute } from '@/lib/checklists/routes'

// Por dónde pasa cada checklist (src/lib/checklists/routes.ts), para el índice: cuántos pasos o
// almas tiene y en qué paso cae cada Dofus.

const egg = (name: string) => ({
  id: 1,
  url: `/media/${name}.png`,
  filename: `${name}.png`,
  width: 128,
  height: 128,
  sizes: {},
})
const guide = (name: string, slug: string, state = 'published') => ({
  id: 3,
  name,
  slug,
  state,
  color: '#875cd2',
  dofus: { id: 4, name, image: egg(slug) },
})
const step = (stepId: string, dofus: unknown[] = []) => ({
  stepId,
  segments: [{ kind: 'plain', text: `Paso ${stepId}.` }],
  achievements: [],
  quests: [],
  needs: [],
  bosses: [],
  figure: {},
  dofus,
})
const route = (checklist: Record<string, unknown>, more: Record<string, unknown> = {}) =>
  checklistRoute({
    checklist: {
      id: 7,
      name: 'Dofus Nebuloso',
      slug: 'checklist-nebuloso',
      state: 'published',
      steps: [step('a'), step('b'), step('c')],
      updatedAt: '',
      createdAt: '',
      ...checklist,
    },
    torreLevels: {},
    questGraph: {},
    checklists: [],
    questGuides: {},
    achievementPages: {},
    mentions: {},
    ...more,
  } as never)

describe('checklistRoute', () => {
  it('cada Dofus, en el paso que lo da, con su huevo y su guía si está publicada', () => {
    const steps = [
      step('a', [guide('Dofawa', 'dofawa')]),
      step('b'),
      step('c', [guide('Dofus Ébano', 'dofus-ebano', 'preparing')]),
    ]
    expect(route({ dofusGuide: null, steps })).toEqual({
      id: 7,
      kind: 'steps',
      size: 3,
      dofus: [
        {
          name: 'Dofawa',
          href: '/dofawa',
          n: 1,
          egg: expect.objectContaining({ src: '/media/dofawa.png' }),
        },
        { name: 'Dofus Ébano', n: 3, egg: expect.anything() },
      ],
      steps: [{ name: 'Paso a' }, { name: 'Paso b' }, { name: 'Paso c' }],
    })
  })

  it('el suyo cae en el último paso si ninguno dice que lo da', () => {
    const own = guide('Dofus Nebuloso', 'dofus-nebuloso')
    expect(route({ dofusGuide: own }).dofus).toMatchObject([
      { name: 'Dofus Nebuloso', href: '/dofus-nebuloso', n: 3 },
    ])
    const steps = [step('a', [own]), step('b')]
    expect(route({ dofusGuide: own, steps }).dofus.map(({ n }) => n)).toEqual([1])
  })

  it('sin guía de Dofus ni Dofus en sus pasos, ninguno', () => {
    expect(route({ dofusGuide: null }).dofus).toEqual([])
    expect(route({ dofusGuide: 5 }).dofus).toEqual([])
  })

  it('una de almas cuenta sus almas y su Dofus no cae en ningún paso', () => {
    const found = route(
      { kind: 'souls', steps: [], dofusGuide: guide('Dofus Ocre', 'dofus-ocre') },
      { souls: { stages: [], monsters: {}, subareas: {}, dungeons: [] } },
    )
    expect(found).toMatchObject({ kind: 'souls', size: 0, dofus: [{ name: 'Dofus Ocre' }] })
    expect(found.dofus[0]).not.toHaveProperty('n')
  })
})
