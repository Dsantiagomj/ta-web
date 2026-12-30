import { describe, expect, it } from 'vitest'

import type { SharedQuests } from '@/lib/achievements/page'
import { partQuestRows, questRowsAttr, type PartDoc } from '@/lib/dofus-guides/page'

// Las filas de misiones de un Dofus para el porcentaje de su tarjeta (QUEST-2): las recorre como
// countParts, con las misiones de DofusDB de cada fila.

const pages = new Map([
  [
    1,
    [
      { name: 'Consejo de clase', ids: [100] },
      { name: 'Misión de clase', ids: [101, 102] },
    ],
  ],
  [2, [{ name: 'Otra', ids: [200] }]],
])
const guides = new Map([
  [10, 300],
  [11, 301],
  [12, 302],
])
const rows = (parts: PartDoc[]) =>
  partQuestRows(
    parts,
    (id) => pages.get(id) ?? null,
    (id) => guides.get(id) ?? null,
  )

describe('partQuestRows', () => {
  it('un logro: las filas de su página, una de alternativas con todas sus misiones', () => {
    expect(rows([{ blockType: 'dofusAchievement', achievement: 1 }])).toEqual([[100], [101, 102]])
  })

  it('un logro con las misiones de Torre: las de sus guías; una fila de varias guías, todas', () => {
    const part: PartDoc = {
      blockType: 'dofusAchievement',
      achievement: 1,
      pageQuests: false,
      ownQuests: [
        { title: 'a', guides: [10] },
        { title: 'b - c', guides: [11, 12] },
        { title: 'd' },
      ],
    }
    expect(rows([part])).toEqual([[300], [301, 302]])
  })

  it('una fila de Torre sin misión propia es la de su nombre en la página del logro', () => {
    // «Misión de clase» enlaza la guía con la lista de todas (99, sin misión): vale cualquiera.
    const part: PartDoc = {
      blockType: 'dofusAchievement',
      achievement: 1,
      pageQuests: false,
      ownQuests: [
        { title: 'a', guides: [10] },
        { title: ' Misión de Clase', guides: [99] },
        { title: 'Consejo de clase', guides: [11] },
        { title: 'Sin pareja', guides: [99] },
      ],
    }
    expect(rows([part])).toEqual([[300], [101, 102], [301]])
  })

  it('un metalogro, filas sueltas y una misión: sin el logro que no se ve ni lo que no es misión', () => {
    const parts: PartDoc[] = [
      {
        blockType: 'dofusMetalogro',
        name: 'm',
        achievements: [{ achievement: 2 }, { achievement: 9 }],
      },
      {
        blockType: 'dofusQuests',
        quests: [{ guide: 10 }, { link: '/otra', title: 'Logro: x' }, { guide: 99 }],
      },
      { blockType: 'dofusQuest', guide: { id: 11 } },
    ]
    expect(rows(parts)).toEqual([[200], [300], [301]])
  })
})

describe('las misiones que una guía explica juntas', () => {
  const together = { ids: [300, 301, 302], oneGuide: true }
  const shared = new Map([300, 301, 302].map((id) => [id, together] as const))
  const of = (parts: PartDoc[], map: SharedQuests) =>
    partQuestRows(
      parts,
      () => [{ name: 'El safari de almas', ids: [302, 300, 301] }],
      (id) => guides.get(id) ?? null,
      map,
    )
  const own: PartDoc = {
    blockType: 'dofusAchievement',
    achievement: 1,
    pageQuests: false,
    ownQuests: [
      { title: 'a', guides: [10] },
      { title: 'b', guides: [10] },
      { title: 'c', guides: [10] },
    ],
  }

  it('varias filas con la misma guía (el Dosaurio) son sus misiones, una vez cada una', () => {
    expect(of([own], shared)).toEqual([[300], [301], [302]])
  })

  it('la fila de la página de logro también', () => {
    expect(of([{ blockType: 'dofusAchievement', achievement: 1 }], shared)).toEqual([
      [300],
      [301],
      [302],
    ])
  })

  it('si cada una tiene su guía, la fila de una guía es solo la suya', () => {
    const apart = new Map([...shared].map(([id, set]) => [id, { ...set, oneGuide: false }]))
    expect(of([{ blockType: 'dofusQuest', guide: 11 }], apart)).toEqual([[301]])
  })
})

describe('questRowsAttr', () => {
  it('filas por espacios y alternativas por comas; sin filas, nada', () => {
    expect(questRowsAttr([[1], [2, 3]])).toBe('1 2,3')
    expect(questRowsAttr([])).toBeUndefined()
  })
})
