import { existsSync } from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'

import { generateMetadata } from '@/app/(frontend)/novedades/[[...ruta]]/page'
import { NewsPage } from '@/components/news/NewsPage'
import { newsStrings } from '@/components/news/strings'
import { isDraft, type News, newsDays, newsMonths, type NewsDay } from '@/lib/news/news'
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

  it('lo publicado no cuenta el tablero de anuncios hasta que se encienda', () => {
    // La novedad espera en `next`. Al encenderlo (`BOARD_ENABLED`), esta prueba se quita.
    const published = [
      ...all.days,
      ...(all.next && isDraft(all.next) && all.next.approved ? [all.next] : []),
    ]
    const texts = published.flatMap((day) => [
      ...day.items.flatMap((item) => [item.title, item.text, item.href]),
      ...day.small.map((line) => line.text),
    ])
    expect(texts.join(' ')).not.toMatch(/tablero/i)
  })
})

describe('newsMonths', () => {
  const day = (date: string): NewsDay => ({ date, versions: [], items: [], small: [] })

  it('agrupa por mes y escribe las fechas en español', () => {
    expect(newsMonths([day('2027-01-02'), day('2026-12-31'), day('2026-12-01')])).toEqual([
      {
        id: '2027-01',
        title: 'Enero de 2027',
        days: [{ ...day('2027-01-02'), label: '2 de enero' }],
      },
      {
        id: '2026-12',
        title: 'Diciembre de 2026',
        days: [
          { ...day('2026-12-31'), label: '31 de diciembre' },
          { ...day('2026-12-01'), label: '1 de diciembre' },
        ],
      },
    ])
  })
})

describe('NewsPage', () => {
  const markup = renderToStaticMarkup(<NewsPage days={newsDays()} />)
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

  it('solo la captura de la primera novedad se pide antes, y en oscuro, el modo de entrada', () => {
    const item = (name: string) => ({
      icon: 'game/mision.webp',
      title: name,
      text: 'Un texto.',
      href: '/',
      link: 'Ver',
      image: { name, alt: 'Una captura.', width: 800, height: 500 },
    })
    const day = { versions: ['v1.0.0'], small: [] }
    const shots = renderToStaticMarkup(
      <NewsPage
        days={[
          { ...day, date: '2026-12-23', items: [item('uno'), item('dos')] },
          { ...day, date: '2026-12-22', items: [item('tres')] },
        ]}
      />,
    ).match(/<img[^>]+novedades[^>]+>/g)
    expect(shots).toHaveLength(6)
    const early = shots?.filter((img) => !img.includes('loading="lazy"'))
    expect(early).toEqual([expect.stringContaining('uno-dark.webp')])
    expect(early?.[0]).toContain('fetchPriority="high"')
  })

  it('lo de Premium lleva su etiqueta y la nota dice que aún no ha abierto, sin fecha', () => {
    const premium = all.days.flatMap((d) => [...d.items, ...d.small]).filter((n) => n.premium)
    // Una por novedad y la de la nota.
    expect(markup.match(/class="nv-tag"/g)).toHaveLength(premium.length + 1)
    expect(text).toContain('Lo que lleva la etiqueta Premium se podrá usar cuando abra.')
    expect(text).not.toMatch(/muy pronto/i)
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
