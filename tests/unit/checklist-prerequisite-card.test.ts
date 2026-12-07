import { describe, expect, it } from 'vitest'

import type { SearchIndex } from '@/lib/search/guide-index'
import { titleLinks } from '@/lib/site/title-links'
import { prerequisiteLook, prerequisiteParts } from '@/lib/checklists/prerequisite-card'

describe('prerequisiteParts: el texto de Torre, partido sin cambiar lo que dice', () => {
  it.each([
    [
      'Ganadería · General: Logro "Primeriza".',
      { zone: 'Ganadería · General', title: 'Logro "Primeriza"', optional: false },
    ],
    [
      'General: Logro "Con bases sólidas". (Completo)',
      { zone: 'General', title: 'Logro "Con bases sólidas"', detail: 'Completo', optional: false },
    ],
    [
      'Isla de Otomaï: Logro "Turbera maldita", misión 1: El guardián del puente de la muerte, misión 4: El caballero negro y rosa.',
      {
        zone: 'Isla de Otomaï',
        title:
          'Logro "Turbera maldita", misión 1: El guardián del puente de la muerte, misión 4: El caballero negro y rosa',
        optional: false,
      },
    ],
    [
      'Isla de Otomaï: Logro "Altos vuelos", misión 1: Escaeroplano de alta velocidad. (Opcional pero útil)',
      {
        zone: 'Isla de Otomaï',
        title: 'Logro "Altos vuelos", misión 1: Escaeroplano de alta velocidad',
        detail: 'Útil',
        optional: true,
      },
    ],
    [
      'Misiones de mundo: Logro "Ángeles y demonios", misión 1: Limpieza general. (Opcionales pero útiles)',
      {
        zone: 'Misiones de mundo',
        title: 'Logro "Ángeles y demonios", misión 1: Limpieza general',
        detail: 'Útiles',
        optional: true,
      },
    ],
    ['Campesino nivel 100', { title: 'Campesino', detail: 'Nivel 100', optional: false }],
    [
      'Un oficio de recolección nivel 200 (campesino, alquimista, leñador, pescador, etc.)',
      {
        title: 'Un oficio de recolección',
        detail: 'Nivel 200 · Campesino, alquimista, leñador, pescador, etc.',
        optional: false,
      },
    ],
    [
      'Herrero nivel 100+ (opcional, para ser autosuficiente)',
      { title: 'Herrero', detail: 'Nivel 100+ · Para ser autosuficiente', optional: true },
    ],
    [
      'Captura de almas (obligatorio)',
      { title: 'Captura de almas', detail: 'Obligatorio', optional: false },
    ],
    [
      'Zanahowia Sabwosa (no obligatorio, útil para el paso 64)',
      { title: 'Zanahowia Sabwosa', detail: 'Útil para el paso 64', optional: true },
    ],
    [
      'Isla de Frigost: Logro "Problemas y soluciones", misión 2: Star ski y Dutch. (Muy importante: da los esquís)',
      {
        zone: 'Isla de Frigost',
        title: 'Logro "Problemas y soluciones", misión 2: Star ski y Dutch',
        detail: 'Muy importante: da los esquís',
        optional: false,
      },
    ],
    // Sin zona: lo que va antes de «: » nombra un logro.
    [
      'Logro "Turbera maldita", misión 1: El guardián',
      { title: 'Logro "Turbera maldita", misión 1: El guardián', optional: false },
    ],
    ['Nivel mínimo 150', { title: 'Nivel mínimo 150', optional: false }],
  ])('%s', (text, parts) => {
    expect(prerequisiteParts(text)).toEqual(parts)
  })
})

describe('prerequisiteLook: el icono y la guía de un prerrequisito', () => {
  const mentions = {
    Primeriza: { achievement: null },
    'Turbera maldita': { achievement: 'turbera-maldita' },
    'El despertar de Pandala': { quest: 'el-despertar-de-pandala' },
    'Pan Koko Mío': { achievement: null, quest: 'pan-koko-mio' },
  }

  it('un logro citado lleva su icono y, sin página, ningún enlace', () => {
    expect(prerequisiteLook('Ganadería · General: Logro "Primeriza".', mentions)).toEqual({
      icon: { kind: 'achievement', name: 'Primeriza' },
    })
  })

  it('pedir misiones de un logro es una misión, y enlaza la página del logro', () => {
    expect(
      prerequisiteLook('Isla de Otomaï: Logro "Turbera maldita", misión 1: El guardián.', mentions),
    ).toEqual({ icon: { kind: 'quest' }, href: '/turbera-maldita' })
  })

  it('una misión citada enlaza su guía', () => {
    expect(
      prerequisiteLook('Isla de Pandala: misión "El despertar de Pandala".', mentions),
    ).toEqual({ icon: { kind: 'quest' }, href: '/el-despertar-de-pandala' })
  })

  it('sin página de logro, enlaza la guía de la misión con ese nombre', () => {
    expect(prerequisiteLook('Isla de Moon: Logro "Pan Koko Mío", misión 1.', mentions).href).toBe(
      '/pan-koko-mio',
    )
  })

  it('los oficios que nombra, en su orden', () => {
    expect(prerequisiteLook('Fabricante y Escultor nivel 10', {}).icon).toEqual({
      kind: 'jobs',
      jobs: ['fabricante', 'escultor'],
    })
    expect(
      prerequisiteLook(
        'Un oficio de recolección nivel 200 (campesino, alquimista, leñador, pescador, etc.)',
        {},
      ).icon,
    ).toEqual({ kind: 'jobs', jobs: ['campesino', 'alquimista', 'leñador', 'pescador'] })
  })

  it('el hechizo que nombra', () => {
    expect(prerequisiteLook('Captura de almas (obligatorio)', {}).icon).toEqual({
      kind: 'spell',
      spell: 'captura de almas',
    })
  })

  it('lo que no reconoce lleva la marca de misión', () => {
    expect(prerequisiteLook('Nivel mínimo 150', {})).toEqual({ icon: { kind: 'quest' } })
  })
})

describe('prerequisiteLook: nombres que son una página publicada', () => {
  const titles = titleLinks({
    guides: [['Dos alientos, una inspiración', 'dos-alientos-una-inspiracion', null, 50]],
  } as SearchIndex)

  it('un nombre citado sin misión ni logro en DofusDB enlaza su página por el título', () => {
    expect(
      prerequisiteLook('Isla de Moon: "Dos alientos, una inspiración".', {}, { titles }).href,
    ).toBe('/dos-alientos-una-inspiracion')
  })

  it('el enlace de la misión conocida no cambia', () => {
    const mentions = { 'Dos alientos, una inspiración': { quest: 'la-mia' } }
    expect(prerequisiteLook('"Dos alientos, una inspiración"', mentions, { titles }).href).toBe(
      '/la-mia',
    )
  })

  it('no se enlaza a sí misma', () => {
    expect(
      prerequisiteLook(
        '"Dos alientos, una inspiración"',
        {},
        {
          titles,
          except: '/dos-alientos-una-inspiracion',
        },
      ).href,
    ).toBeUndefined()
  })
})
