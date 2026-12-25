import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SlugSource } from '@/app/(frontend)/[slug]/slug-source'

// El título, la descripción y la tarjeta de cada tipo de página de /<slug>, escritos tal cual: son lo
// que enseña Google. Y el orden en que se busca el slug: de quien lo tiene primero es la página.

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next/cache', () => ({ unstable_cache: (read: unknown) => read }))
vi.mock('@/app/(frontend)/site-data', () => ({}))

import { slugSeo } from '@/app/(frontend)/[slug]/seo-data'
import { SlugContent } from '@/app/(frontend)/[slug]/slug-page'

const asked: string[] = []
/** Una página que solo tiene lo que se le da, y apunta lo que se le pide. */
const source = (found: Partial<Record<keyof SlugSource, unknown>>) =>
  Object.fromEntries(
    ['guide', 'achievement', 'dofus', 'sitePage', 'checklist', 'checklistDetails'].map((name) => [
      name,
      async (slug: string) => {
        asked.push(`${name} ${slug}`)
        return found[name as keyof SlugSource] ?? null
      },
    ]),
  ) as unknown as SlugSource

const dates = {
  createdAt: '2026-01-01T00:00:00.000Z',
  contentUpdatedAt: '2026-02-02T00:00:00.000Z',
}
const DATES = { published: dates.createdAt, modified: dates.contentUpdatedAt }
const paragraph = (text: string) => ({
  root: { children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] },
})
const guide = {
  slug: 'la-mision',
  title: 'La misión',
  quest: { id: 1, levelMin: 60, rewards: { experience: 12500 } },
  ...dates,
}
const sitePage = {
  slug: 'contacto',
  title: 'Contacto',
  state: 'published',
  body: [{ blockType: 'richText', content: paragraph('Escríbeme por Discord.') }],
  ...dates,
}
const checklist = {
  slug: 'checklist-nebuloso',
  name: 'Dofus Nebuloso',
  kind: 'steps',
  state: 'published',
  ...dates,
}
const zoneBackground = { src: '/zona.webp' }

beforeEach(() => {
  asked.length = 0
})

describe('slugSeo', () => {
  it('una guía de misión, con el título y la descripción que se escriben solos', async () => {
    const seo = await slugSeo('x', source({ guide: { guide, zoneBackground, preview: false } }))
    expect(seo).toEqual({
      title: 'La misión: guía de la misión de Dofus',
      description:
        'Guía paso a paso de la misión La misión de Dofus, de nivel 60: requisitos, recompensas (12 500 XP) y cómo completarla.',
      headline: 'La misión',
      url: '/la-mision',
      preview: false,
      card: { kind: 'quest', title: 'La misión', art: { kind: 'zone', src: '/zona.webp' } },
      dates: DATES,
      article: true,
    })
  })

  it('una guía sin nivel, sin experiencia y sin fondo', async () => {
    const page = { guide: { ...guide, quest: null }, preview: true }
    expect(await slugSeo('x', source({ guide: page }))).toMatchObject({
      description:
        'Guía paso a paso de la misión La misión de Dofus: requisitos, recompensas y cómo completarla.',
      preview: true,
      card: { art: null },
    })
  })

  it('en una guía gana lo que escribió Torre, sin espacios a los lados', async () => {
    const seo = { metaTitle: ' Mi título ', metaDescription: ' Mi descripción ' }
    expect(await slugSeo('x', source({ guide: { guide: { ...guide, seo } } }))).toMatchObject({
      title: 'Mi título',
      description: 'Mi descripción',
      headline: 'La misión',
    })
  })

  it('en una guía, cada campo que Torre dejó en blanco se escribe solo', async () => {
    const seo = { metaTitle: '  ', metaDescription: 'Mi descripción' }
    expect(await slugSeo('x', source({ guide: { guide: { ...guide, seo } } }))).toMatchObject({
      title: 'La misión: guía de la misión de Dofus',
      description: 'Mi descripción',
    })
  })

  it('un logro dice cuántas misiones tiene', async () => {
    const page = { slug: 'el-logro', name: 'El logro', quests: [{}, {}], ...dates }
    const seo = await slugSeo(
      'x',
      source({ achievement: { page, zoneBackground, preview: false } }),
    )
    expect(seo).toEqual({
      title: 'El logro: logro de Dofus',
      description:
        'Las 2 misiones del logro El logro de Dofus, en orden, con la guía de cada una, lo que necesitas y las recompensas.',
      headline: 'El logro',
      url: '/el-logro',
      preview: false,
      card: { kind: 'achievement', title: 'El logro', art: { kind: 'zone', src: '/zona.webp' } },
      dates: DATES,
      article: true,
    })
  })

  it('un logro sin misiones', async () => {
    const page = { slug: 'el-logro', name: 'El logro', quests: null }
    expect(await slugSeo('x', source({ achievement: { page, preview: true } }))).toMatchObject({
      description: 'Lo que pide el logro El logro de Dofus y sus recompensas.',
      preview: true,
      card: { art: null },
      dates: { published: null, modified: null },
    })
  })

  it('una guía de Dofus, con su huevo', async () => {
    const dofus = { slug: 'dofus-ocre', name: 'Dofus Ocre', egg: { url: '/huevo.png' }, ...dates }
    expect(await slugSeo('x', source({ dofus: { guide: dofus, preview: false } }))).toEqual({
      title: 'Dofus Ocre: guía de Dofus',
      description:
        'Cómo conseguir el Dofus Ocre en Dofus: qué pide, qué logros y misiones lo dan, en orden, con la guía de cada misión.',
      headline: 'Dofus Ocre',
      url: '/dofus-ocre',
      preview: false,
      card: { kind: 'dofus', title: 'Dofus Ocre', art: { kind: 'egg', src: '/huevo.png' } },
      dates: DATES,
      article: true,
    })
  })

  it('una página suelta: su título y el principio de su texto', async () => {
    expect(await slugSeo('x', source({ sitePage: { page: sitePage, preview: false } }))).toEqual({
      title: 'Contacto',
      description: 'Escríbeme por Discord.',
      headline: 'Contacto',
      url: '/contacto',
      preview: false,
      card: { kind: 'page', title: 'Contacto' },
      dates: DATES,
      article: true,
    })
  })

  it('una página suelta sin texto se describe con su título; si Torre escribió algo, gana', async () => {
    const empty = { ...sitePage, body: [] }
    expect(await slugSeo('x', source({ sitePage: { page: empty } }))).toMatchObject({
      description: 'Contacto',
    })
    const seo = { metaTitle: ' Mi título ', metaDescription: ' Mi descripción ' }
    expect(await slugSeo('x', source({ sitePage: { page: { ...empty, seo } } }))).toMatchObject({
      title: 'Mi título',
      description: 'Mi descripción',
      headline: 'Contacto',
    })
  })

  it('una checklist: su descripción si la tiene, y sin Article', async () => {
    const seo = await slugSeo('x', source({ checklist: { checklist, preview: false } }))
    expect(seo).toEqual({
      title: 'Checklist del Dofus Nebuloso',
      description:
        'La checklist del Dofus Nebuloso: los pasos de la guía de Torre con sus misiones y objetivos y lo que necesitas.',
      headline: 'Checklist del Dofus Nebuloso',
      url: '/checklist-nebuloso',
      preview: false,
      card: { kind: 'checklist', title: 'Checklist del Dofus Nebuloso' },
      dates: DATES,
      article: false,
    })
    const described = { ...checklist, description: 'La de Torre' }
    expect(await slugSeo('x', source({ checklist: { checklist: described } }))).toMatchObject({
      description: 'La de Torre',
    })
  })

  it('una checklist de almas se llama por su nombre', async () => {
    const souls = { ...checklist, kind: 'souls', name: 'Almas del Ocre' }
    expect(await slugSeo('x', source({ checklist: { checklist: souls } }))).toMatchObject({
      title: 'Almas del Ocre',
      headline: 'Almas del Ocre',
      card: { title: 'Almas del Ocre' },
    })
  })

  it('con el nombre de su Dofus no se confunde con la guía de Dofus', async () => {
    const souls = { ...checklist, kind: 'souls', name: 'Dofus Ocre' }
    expect(await slugSeo('x', source({ checklist: { checklist: souls } }))).toMatchObject({
      title: 'Checklist del Dofus Ocre',
      headline: 'Checklist del Dofus Ocre',
    })
  })

  it.each([
    ['sitePage', { page: { ...sitePage, state: 'prep' } }],
    ['checklist', { checklist: { ...checklist, state: 'prep' } }],
  ])(
    '%s En preparación: sin metadatos para un visitante, con ellos en la vista previa',
    async (name, page) => {
      expect(await slugSeo('x', source({ [name]: { ...page, preview: false } }))).toBeNull()
      expect(await slugSeo('x', source({ [name]: { ...page, preview: true } }))).toMatchObject({
        preview: true,
      })
    },
  )
})

describe('de quién es un slug', () => {
  const ORDER = ['guide x', 'achievement x', 'dofus x', 'sitePage x', 'checklist x']

  it('los metadatos preguntan en este orden y, sin nadie, no hay página', async () => {
    expect(await slugSeo('x', source({}))).toBeNull()
    expect(asked).toEqual(ORDER)
  })

  it('la página pregunta en el mismo orden y, sin nadie, lo que diga missing', async () => {
    const missing = vi.fn(async () => {
      throw new Error('404')
    })
    await expect(SlugContent({ slug: 'x', source: source({}), missing })).rejects.toThrow('404')
    expect(asked).toEqual(ORDER)
    expect(missing).toHaveBeenCalledWith('x')
  })

  it('quien lo tiene corta la búsqueda', async () => {
    const page = { page: { slug: 'el-logro', name: 'El logro' }, preview: false }
    await slugSeo('x', source({ achievement: page, dofus: { guide: {} } }))
    expect(asked).toEqual(['guide x', 'achievement x'])
  })
})
