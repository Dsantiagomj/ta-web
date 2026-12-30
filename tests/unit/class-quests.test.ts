import { describe, expect, it } from 'vitest'

import { classQuests } from '@/lib/achievements/class-quests'

// La misión de clase de una zona (docs/agents/design/achievements-dofus.md, Class quest): la fila de un
// logro cuyas misiones pide el juego cada una a una clase.

const FECA = { dofusId: 1963, name: 'Visita de inspección', startCriterion: 'Qf=2009&PG=1' }
const XELOR = { dofusId: 1967, name: 'Tarot, cuéntamelo', startCriterion: 'Qf=2009&PG=5' }
const BELIADE = { dofusId: 2566, name: 'La patrulla Kanino', startCriterion: 'Qf=2009&PG=21' }
const guides = new Map([
  [1963, '/visita-de-inspeccion'],
  [1967, '/tarot-cuentamelo'],
  [2566, '/la-patrulla-kanino'],
])

describe('classQuests', () => {
  it('una por clase, en el orden del juego, con su guía', () => {
    expect(classQuests([[BELIADE, XELOR, FECA]], guides)).toEqual([
      { slug: 'feca', name: 'Feca', title: 'Visita de inspección', href: '/visita-de-inspeccion' },
      { slug: 'xelor', name: 'Xelor', title: 'Tarot, cuéntamelo', href: '/tarot-cuentamelo' },
      {
        slug: 'beliade',
        name: 'Belíade',
        title: 'La patrulla Kanino',
        href: '/la-patrulla-kanino',
      },
    ])
  })

  it('unas alternativas que no son de una clase cada una no lo son', () => {
    const forAll = {
      dofusId: 1960,
      name: 'Aquí huele a gas',
      startCriterion: '(Qf=1841&PG=18)|(Qf=1677&PG=17)',
    }
    expect(classQuests([[FECA, forAll]], guides)).toEqual([])
    expect(classQuests([[FECA, { ...XELOR, startCriterion: null }]], guides)).toEqual([])
    // «No de esta clase» y las dos de la misma tampoco.
    expect(classQuests([[FECA, { ...XELOR, startCriterion: 'PG!5' }]], guides)).toEqual([])
    expect(classQuests([[FECA, { ...XELOR, startCriterion: 'PG=1' }]], guides)).toEqual([])
    expect(classQuests([[FECA]], guides)).toEqual([])
  })

  it('la que no tiene guía publicada no sale; con menos de dos, ninguna', () => {
    const two = new Map([...guides].slice(1))
    expect(classQuests([[BELIADE, XELOR, FECA]], two).map(({ slug }) => slug)).toEqual([
      'xelor',
      'beliade',
    ])
    expect(classQuests([[XELOR, FECA]], two)).toEqual([])
  })
})
