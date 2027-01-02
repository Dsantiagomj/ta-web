import { existsSync } from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'

import { generateMetadata } from '@/app/(frontend)/novedades/[[...ruta]]/page'
import { NewsPage } from '@/components/news/NewsPage'
import { newsStrings } from '@/components/news/strings'
import { NEWS_ART, NEWS_PLACES } from '@/components/news/places'
import {
  isDraft,
  latestNews,
  type News,
  newsDays,
  newsMonths,
  type NewsDay,
  type NewsItem,
} from '@/lib/news/news'
import news from '@/lib/news/news.json'
import { resolveSiteSettings } from '@/lib/site-copy/resolve'

vi.mock('@/app/(frontend)/site-data', () => ({
  loadSiteSettings: async () => resolveSiteSettings(null),
}))

// «Novedades» (DESIGN.md, News page): lo que cambió en la web para quien la lee.

const all = news as News
const next = all.next && isDraft(all.next) ? all.next : { items: [], small: [] }
const items = [...all.days, next].flatMap((day) => day.items)
const small = [...all.days, next].flatMap((day) => day.small)
const file = (src: string) => path.join('public/img', src)

describe('news.json', () => {
  it('los días van del más nuevo al más viejo, sin repetir fecha ni versión, y ninguno vacío', () => {
    const dates = all.days.map((day) => day.date)
    for (const date of dates) expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(dates).toEqual([...new Set(dates)].sort().reverse())
    const versions = [...all.days.flatMap((d) => d.versions), ...all.quiet.map((q) => q.version)]
    for (const version of versions) expect(version).toMatch(/^v\d+\.\d+\.\d+/)
    expect(new Set(versions).size).toBe(versions.length)
    for (const day of all.days) {
      expect(day.versions.length, day.date).toBeGreaterThan(0)
      expect(day.items.length + day.small.length, day.date).toBeGreaterThan(0)
    }
  })

  it('cada novedad enlaza una página del sitio y tiene su dibujo, nunca ampliado', async () => {
    for (const { href, icon, title } of items) {
      expect(href, title).toMatch(/^\/(?!\/)/)
      expect(existsSync(file(icon)), icon).toBe(true)
      const { width = 0, height = 0 } = await sharp(file(icon)).metadata()
      expect(Math.max(width, height), icon).toBeGreaterThanOrEqual(48)
    }
  })

  it('cada novedad dice en qué sitio del juego sale', () => {
    for (const { place, title } of items) expect(Object.keys(NEWS_PLACES), title).toContain(place)
  })

  it('el arte propio de la página mide lo que dice', async () => {
    for (const { src, width, height } of Object.values(NEWS_ART))
      expect(await sharp(`public${src}`).metadata()).toMatchObject({ width, height })
  })

  it('cada captura existe en claro y en oscuro, con el tamaño que dice y ligera', async () => {
    for (const { image } of items) {
      if (!image) continue
      expect(image.alt.length, image.name).toBeGreaterThan(20)
      for (const mode of ['dark', 'light']) {
        const { width, height, format } = await sharp(
          file(`novedades/${image.name}-${mode}.webp`),
        ).metadata()
        expect({ width, height, format }, image.name).toEqual({
          width: image.width,
          height: image.height,
          format: 'webp',
        })
      }
    }
  })

  it('habla para jugadores: sin versiones, PR ni palabras de programador', () => {
    const texts = [...items.flatMap((i) => [i.title, i.text, i.link]), ...small.map((s) => s.text)]
    for (const text of texts) {
      expect(text).not.toMatch(/v\d+\.\d|#\d|\b(API|caché|CDN|servidor web|refactor|PR|bug)\b/i)
    }
  })
})

const day = (date: string, rest: Partial<NewsDay> = {}): NewsDay => ({
  date,
  versions: ['v1.0.0'],
  items: [],
  small: [],
  ...rest,
})
const item = (title: string, rest: Partial<NewsItem> = {}): NewsItem => ({
  icon: 'game/mision.webp',
  place: 'guides',
  title,
  text: 'Un texto.',
  href: '/',
  link: 'Ver',
  ...rest,
})

describe('newsMonths', () => {
  it('agrupa por mes y escribe las fechas en español', () => {
    const days = [day('2027-01-02'), day('2026-12-31'), day('2026-12-01')]
    expect(newsMonths(days)).toEqual([
      { id: '2027-01', name: 'enero', year: 2027, days: [{ ...days[0], label: '2 de enero' }] },
      {
        id: '2026-12',
        name: 'diciembre',
        year: 2026,
        days: [
          { ...days[1], label: '31 de diciembre' },
          { ...days[2], label: '1 de diciembre' },
        ],
      },
    ])
  })
})

describe('latestNews', () => {
  it('las más nuevas, cada una de un sitio distinto, con su fecha', () => {
    const days = [
      day('2027-01-02', {
        items: [item('a', { place: 'almanax' }), item('b', { place: 'almanax' })],
      }),
      day('2027-01-01'),
      day('2026-12-31', { items: [item('c', { place: 'board' }), item('d', { place: 'games' })] }),
    ]
    expect(latestNews(days, 2).map(({ title, date, label }) => [title, date, label])).toEqual([
      ['a', '2027-01-02', '2 de enero'],
      ['c', '2026-12-31', '31 de diciembre'],
    ])
    expect(latestNews(days, 9)).toHaveLength(3)
  })
})

const render = (days: NewsDay[]) => renderToStaticMarkup(<NewsPage days={days} />)
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
/** El trozo de la página entre dos marcas de su HTML. */
const part = (html: string, from: string, to: string) =>
  html.slice(html.indexOf(from), html.indexOf(to))

describe('NewsPage', () => {
  const markup = render(newsDays())
  const text = markup.replace(/<[^>]+>/g, '')

  it('pinta cada día publicado, con un ancla por fecha', () => {
    for (const day of all.days) {
      expect(markup).toContain(`id="${day.date}"`)
      for (const { title, href } of day.items) {
        expect(text).toContain(title)
        expect(markup).toContain(`href="${href}"`)
      }
      for (const change of day.small) expect(text).toContain(change.text)
    }
  })

  it('lo del próximo release no sale, ni aprobado ni sin aprobar', () => {
    expect(newsDays()).toBe(all.days)
    for (const { title } of next.items) expect(text).not.toContain(title)
    for (const change of next.small) expect(text).not.toContain(change.text)
  })

  it('el último día va en grande sobre su sitio, que es lo primero que se pide', () => {
    const html = render([
      day('2027-01-02', { items: [item('Una', { place: 'almanax' }), item('Dos')] }),
      day('2026-12-31', { items: [item('Vieja')] }),
    ])
    expect(html).toMatch(/<h2[^>]*>Una<\/h2>/)
    const eager = html.match(/<img[^>]+>/g)?.filter((img) => !img.includes('loading="lazy"'))
    expect(eager).toHaveLength(1)
    expect(eager?.[0]).toContain('paisaje-santuario')
    expect(eager?.[0]).toContain('fetchPriority="high"')
    const now = part(html, 'nv-now', 'nv-path')
    expect(now).toContain('Dos')
    expect(now).not.toContain('Vieja')
  })

  it('un día con mucho: dos cartas junto a la grande y el resto debajo, sin perder nada', () => {
    const titles = ['Una', 'Dos', 'Tres', 'Cuatro', 'Cinco']
    const small = ['a', 'b', 'c', 'd'].map((name) => ({ text: `Arreglo ${name}.` }))
    const html = render([day('2027-01-02', { items: titles.map((title) => item(title)), small })])
    expect(html.match(/class="nv-card"/g)).toHaveLength(2)
    const more = part(html, 'nv-more', '</main>')
    expect(plain(more)).toContain('También el 2 de enero')
    for (const word of ['Cuatro', 'Cinco', 'Arreglo a.', 'Arreglo d.']) expect(more).toContain(word)
    expect(more).not.toContain('Tres')
  })

  it('un último día con solo arreglos también abre la página, sin enlace vacío', () => {
    const html = render([
      day('2027-01-02', { small: [{ text: 'Un arreglo.' }] }),
      day('2026-12-31', { items: [item('Vieja')] }),
    ])
    const now = part(html, 'nv-now', 'nv-path')
    expect(now).toMatch(/<h2[^>]*>Arreglos y mejoras<\/h2>/)
    expect(now).toContain('Un arreglo.')
    expect(now).not.toContain('<a')
  })

  it('el camino va por meses, con el año solo si cambia', () => {
    const html = render(
      ['2027-02-01', '2027-01-20', '2026-12-31', '2026-12-30'].map((date) =>
        day(date, { items: [item(date)] }),
      ),
    )
    const titles = [...html.matchAll(/class="nv-month"[^>]*>([^<]+)</g)].map(([, title]) => title)
    expect(titles).toEqual(['Antes, en enero', 'En diciembre de 2026'])
  })

  it('un solo día no deja un camino vacío', () => {
    expect(render([day('2027-01-02', { items: [item('Una')] })])).not.toContain('nv-path')
  })

  it('una novedad con captura la enseña en claro y en oscuro, sin pedirla antes', () => {
    const image = { name: 'uno', alt: 'Una captura.', width: 800, height: 500 }
    const html = render([day('2027-01-02'), day('2026-12-31', { items: [item('Una', { image })] })])
    const shots = html.match(/<img[^>]+img\/novedades[^>]+>/g)
    expect(shots).toHaveLength(2)
    for (const shot of shots!) expect(shot).toContain('loading="lazy"')
  })

  it('lo de Premium lleva su etiqueta y la nota dice para quién es', () => {
    const premium = all.days.flatMap((d) => [...d.items, ...d.small]).filter((n) => n.premium)
    // Una por novedad y la de la nota.
    expect(markup.match(/class="nv-tag"/g)).toHaveLength(premium.length + 1)
    expect(plain(markup)).toContain('Lo que lleva la etiqueta Premium es para quien tiene Premium.')
    expect(text).not.toMatch(/muy pronto|cuando abra/i)
  })
})

describe('metadatos de /novedades', () => {
  it('título, descripción, canónica y Open Graph', async () => {
    const { title, description } = newsStrings.seo
    expect(title.length).toBeLessThanOrEqual(60)
    expect(description.length).toBeLessThanOrEqual(155)
    expect(await generateMetadata()).toMatchObject({
      title,
      description,
      alternates: { canonical: '/novedades' },
      openGraph: { type: 'website', title, description, url: '/novedades' },
      twitter: { card: 'summary_large_image' },
    })
  })
})
