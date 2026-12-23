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

// Una guía de Dofus y su checklist pueden llamarse igual («Dofus Ocre»).
describe('mentionParts con «checklist» delante', () => {
  const titles = titleLinks({
    guides: [['Dofus Turquesa', 'mision-dofus-turquesa', null, 100]],
    achievements: [['Ocre de ámbar', 'ocre-de-ambar', 'Misiones de Mundo', 8]],
    content: [
      ['dofus', 'Dofus Ocre', '/dofus-ocre', null],
      ['checklist', 'Dofus Ocre', '/lista-ocre', null],
      ['dofus', 'Dofus Esmeralda', '/dofus-esmeralda', null],
      ['checklist', 'Dofus Turquesa', '/lista-turquesa', null],
      ['checklist', 'Ocre de ámbar', '/lista-ambar', null],
    ],
  } as SearchIndex)
  const links = (
    text: string,
    mentions: Parameters<typeof mentionParts>[1] = {},
    linked = new Map<string, string>(),
    except?: string,
  ) =>
    mentionParts(text, mentions, linked, { titles, except }).flatMap((part) =>
      typeof part === 'string' ? [] : [[part.kind, part.href]],
    )

  it('enlaza la checklist con ese nombre, y no la guía de Dofus', () => {
    expect(
      mentionParts('La checklist del «Dofus Ocre» te dice cuáles son.', {}, new Map(), { titles }),
    ).toEqual([
      'La checklist del ',
      { text: 'Dofus Ocre', kind: 'page', href: '/lista-ocre', open: '«', close: '»' },
      ' te dice cuáles son.',
    ])
    expect(links('Mira la checklist «Dofus Ocre»')).toEqual([['page', '/lista-ocre']])
    expect(links('Checklist de "dofus ocre"')).toEqual([['page', '/lista-ocre']])
  })

  it('vale para cada nombre de una lista', () => {
    expect(links('Las checklists «Dofus Turquesa» y «Dofus Ocre»')).toEqual([
      ['page', '/lista-turquesa'],
      ['page', '/lista-ocre'],
    ])
  })

  it('gana a la misión y al logro que se llaman igual', () => {
    const mentions = { 'Dofus Turquesa': { quest: 'mision-dofus-turquesa' } }
    expect(links('la checklist «Dofus Turquesa»', mentions)).toEqual([['page', '/lista-turquesa']])
    expect(
      links('la checklist «Ocre de ámbar»', {}, new Map([['Ocre de ámbar', 'ocre-de-ambar']])),
    ).toEqual([['page', '/lista-ambar']])
  })

  it('sin una checklist con ese nombre, el enlace sale como siempre', () => {
    expect(links('la checklist del «Dofus Esmeralda»')).toEqual([['page', '/dofus-esmeralda']])
    expect(links('la checklist «Nada»')).toEqual([])
    const mentions = { 'Una misión': { quest: 'una-mision' } }
    expect(links('la checklist «Una misión»', mentions)).toEqual([['quest', '/una-mision']])
  })

  it('sin «checklist» justo delante, el enlace sale como siempre', () => {
    expect(links('«Dofus Ocre»')).toEqual([['page', '/dofus-ocre']])
    expect(links('La checklist pide el «Dofus Ocre»')).toEqual([['page', '/dofus-ocre']])
    expect(links('la checklist «Dofus Ocre». Luego, «Dofus Ocre»')).toEqual([
      ['page', '/lista-ocre'],
      ['page', '/dofus-ocre'],
    ])
    const mentions = {
      'Dofus Turquesa': { quest: 'mision-dofus-turquesa' },
      'Ocre de ámbar': { quest: 'mision-ambar', achievement: 'ocre-de-ambar' },
    }
    expect(links('misión «Dofus Turquesa»', mentions)).toEqual([
      ['quest', '/mision-dofus-turquesa'],
    ])
    expect(links('logro «Ocre de ámbar»', mentions)).toEqual([['achievement', '/ocre-de-ambar']])
  })

  it('en su propia página, el nombre de la checklist no lleva a la guía', () => {
    expect(links('esta checklist «Dofus Ocre»', {}, new Map(), '/lista-ocre')).toEqual([])
  })
})
