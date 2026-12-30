import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import type { AchievementPartView, PartView } from '@/lib/dofus-guides/page'
import { readDofusSteps } from '@/lib/dofus-guides/queries'
import { dofusSteps } from '@/lib/dofus-guides/steps'

// Lo que se hace para conseguir un Dofus, como lo enseña el índice /guias-dofus: sus logros en
// orden, o las misiones si solo hay un logro. Sale de las mismas partes que su página.

const quest = (title: string, extra = {}) => ({ position: 1, title, ...extra })
const achievement = (name: string, quests: string[], extra = {}): AchievementPartView => ({
  name,
  href: `/${name.toLowerCase()}`,
  disabled: false,
  quests: quests.map((title) => quest(title, { href: `/${title}` })),
  ...extra,
})
const icon = { src: '/icono.webp', width: 64, height: 64 }
const part = (view: AchievementPartView): PartView => ({ kind: 'achievement', achievement: view })

describe('dofusSteps', () => {
  it('con varios logros, cada uno con sus misiones, también los de un metalogro', () => {
    const parts: PartView[] = [
      part(achievement('Uno', ['a', 'b'], { icon })),
      {
        kind: 'metalogro',
        name: 'Metalogro',
        achievements: [achievement('Dos', ['c']), achievement('Tres', [])],
      },
    ]
    expect(dofusSteps(parts, 'dofus-x')).toEqual({
      title: 'Los logros, en orden',
      steps: [
        { name: 'Uno', href: '/dofus-x#p1', meta: '2 misiones', icon: '/icono.webp' },
        { name: 'Dos', href: '/dofus-x#p2', meta: '1 misión' },
        { name: 'Tres', href: '/dofus-x#p3' },
      ],
      more: 0,
    })
  })

  it('con un solo logro, sus misiones, bajo su nombre', () => {
    expect(dofusSteps([part(achievement('Uno', ['a', 'b']))], 'dofus-x')).toEqual({
      title: 'Uno',
      href: '/uno',
      steps: [
        { name: 'a', href: '/dofus-x#m1' },
        { name: 'b', href: '/dofus-x#m2' },
      ],
      more: 0,
    })
  })

  it('un logro sin misiones es el paso', () => {
    expect(dofusSteps([part(achievement('Uno', []))], 'dofus-x')).toEqual({
      title: 'El logro',
      steps: [{ name: 'Uno', href: '/dofus-x#p1' }],
      more: 0,
    })
  })

  it('las misiones sueltas además de los logros se cuentan aparte; lo que no es misión, no', () => {
    const parts: PartView[] = [
      part(achievement('Uno', ['a'])),
      {
        kind: 'quests',
        quests: [quest('b'), quest('Logro: c', { kind: 'link' as const }), quest('d')],
      },
      { kind: 'quest', quest: quest('e') },
    ]
    const { steps, more } = dofusSteps(parts, 'dofus-x')
    expect(more).toBe(3)
    expect(steps).toEqual([{ name: 'a', href: '/dofus-x#m1' }])
  })

  it('sin logros, sus misiones; una sola lo dice', () => {
    const one: PartView = { kind: 'quest', quest: quest('Un huevo', { href: '/un-huevo' }) }
    expect(dofusSteps([one], 'dofawa')).toEqual({
      title: 'Una sola misión',
      steps: [{ name: 'Un huevo', href: '/dofawa#m1' }],
      more: 0,
    })
    const two = dofusSteps([one, { kind: 'quests', quests: [quest('Otra')] }], 'dofawa')
    expect(two).toEqual({
      title: 'Las misiones, en orden',
      steps: [
        { name: 'Un huevo', href: '/dofawa#m1' },
        { name: 'Otra', href: '/dofawa#m2' },
      ],
      more: 0,
    })
  })

  it('cada parada lleva a la suya aunque haya otras entre medias', () => {
    const parts: PartView[] = [
      part(achievement('Uno', ['a'])),
      { kind: 'quests', title: 'Aparte', quests: [quest('b')] },
      part(achievement('Dos', ['c'])),
    ]
    expect(dofusSteps(parts, 'dofus-x').steps.map((step) => step.href)).toEqual([
      '/dofus-x#p1',
      '/dofus-x#p3',
    ])
  })

  it('un enlace suelto no es una parada, y los de después conservan la suya', () => {
    const quests = [quest('Logro: c', { kind: 'link' as const }), quest('b')]
    expect(dofusSteps([{ kind: 'quests', quests }], 'x').steps).toEqual([
      { name: 'b', href: '/x#m2' },
    ])
  })

  it('una guía escrita paso a paso, sin logros ni misiones, lleva a la guía', () => {
    expect(dofusSteps([], 'pinata-de-pino')).toEqual({
      title: 'Cómo se consigue',
      steps: [{ name: 'Sigue el paso a paso', href: '/pinata-de-pino' }],
      more: 0,
    })
  })
})

describe('readDofusSteps', () => {
  it('lee cada cosa una vez para todos los Dofus, como un visitante, con su checklist', async () => {
    const docs: Record<string, object[]> = {
      'dofus-guides': [
        { id: 1, slug: 'uno', parts: [{ blockType: 'dofusQuests', quests: [{ guide: 2 }] }] },
        { id: 3, slug: 'tres', parts: [{ blockType: 'dofusAchievement', achievement: 4 }] },
      ],
      'quest-guides': [{ id: 2, slug: 'guia', title: 'La guía', quest: { id: 5 } }],
      'achievement-pages': [
        {
          id: 4,
          name: 'El logro',
          slug: 'el-logro',
          state: 'published',
          quests: [{ name: 'Misión', quests: [{ id: 5, dofusId: 50, name: 'Misión' }] }],
        },
      ],
      checklists: [
        { slug: 'checklist-tres', dofusGuide: 3 },
        { slug: 'otra-del-tres', dofusGuide: 3 },
      ],
    }
    const find = vi.fn(
      async ({ collection }: { collection: string; overrideAccess?: boolean }) => ({
        docs: docs[collection] ?? [],
      }),
    )
    const { steps, checklists } = await readDofusSteps({ find } as unknown as Payload)
    expect(steps.get(1)).toEqual({
      title: 'Una sola misión',
      steps: [{ name: 'La guía', href: '/uno#m1' }],
      more: 0,
    })
    expect(steps.get(3)).toMatchObject({ title: 'El logro', checklist: '/checklist-tres' })
    expect([...checklists]).toEqual([[3, '/checklist-tres']])
    const reads = find.mock.calls.map(([args]) => [args.collection, args.overrideAccess])
    expect(reads.filter(([, overrideAccess]) => overrideAccess !== false)).toEqual([])
    expect(reads.length).toBeLessThan(10)
  })
})
