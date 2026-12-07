import { describe, expect, it } from 'vitest'

import { mentionParts } from '@/lib/checklists/mentions'
import { populated, relationId } from '@/lib/checklists/relations'
import type { SearchIndex } from '@/lib/search/guide-index'
import { titleLinks } from '@/lib/site/title-links'
import { fold } from '@/lib/text/fold'

describe('fold', () => {
  it('quita acentos y mayúsculas, como buscan la página y su isla', () => {
    expect(fold('Anutropía ÉPICA')).toBe('anutropia epica')
  })
})

describe('relationId y populated', () => {
  it('dan el ID de una relación poblada o no, y el documento solo si está poblada', () => {
    expect(relationId(7)).toBe(7)
    expect(relationId({ id: 8, name: 'x' })).toBe(8)
    expect(relationId(null)).toBeNull()
    expect(relationId({ id: 'no' })).toBeNull()
    expect(populated({ id: 8 })).toEqual({ id: 8 })
    expect(populated(8)).toBeNull()
  })
})

describe('mentionParts: nombres citados que son una página publicada', () => {
  const titles = titleLinks({
    guides: [['El S.L.I.P. está que arde', 'el-s-l-i-p-esta-que-arde', null, 50]],
    achievements: [['La bendición de Viti', 'la-bendicion-de-viti', 'Krosmoz', 4]],
  } as SearchIndex)

  it('un nombre citado sin misión ni logro en DofusDB enlaza su página por el título', () => {
    expect(mentionParts('Haz «El S.L.I.P. está que arde» hoy', {}, new Map(), { titles })).toEqual([
      'Haz ',
      {
        text: 'El S.L.I.P. está que arde',
        kind: 'quest',
        href: '/el-s-l-i-p-esta-que-arde',
        open: '«',
        close: '»',
      },
      ' hoy',
    ])
  })

  it('un nombre que solo difiere en acentos y mayúsculas enlaza igual, con el tipo de su página', () => {
    const [part] = mentionParts('"la bendicion de viti"', {}, new Map(), { titles })
    expect(part).toMatchObject({ kind: 'achievement', href: '/la-bendicion-de-viti' })
  })

  it('una misión de DofusDB sin guía enlaza la página del título, sin cambiar su tipo', () => {
    const mentions = { 'La bendición de Viti': { quest: null } }
    const [part] = mentionParts('«La bendición de Viti»', mentions, new Map(), { titles })
    expect(part).toMatchObject({ kind: 'quest', href: '/la-bendicion-de-viti' })
  })

  it('un nombre que ya enlaza una guía conserva su enlace', () => {
    const mentions = { 'La bendición de Viti': { quest: 'otra-guia' } }
    const [part] = mentionParts('«La bendición de Viti»', mentions, new Map(), { titles })
    expect(part).toMatchObject({ kind: 'quest', href: '/otra-guia' })
  })

  it('una checklist no enlaza a su propia página', () => {
    const parts = mentionParts('«La bendición de Viti»', {}, new Map(), {
      titles,
      except: '/la-bendicion-de-viti',
    })
    expect(parts).toEqual(['«La bendición de Viti»'])
  })
})
