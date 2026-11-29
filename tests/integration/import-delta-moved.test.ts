import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { loadDelta, type LoadDeltaOptions } from '../../scripts/import/delta/load-delta'
import { compareInventories } from '../../scripts/import/inventory/read'
import { createHtmlToLexical } from '../../scripts/import/rich-text'

import { startPayload } from './payload'

// La importación delta con slugs que cambiaron aquí (los de Squarespace sin «ñ» que pasan a
// «n», o cualquiera que Torre cambie en el panel). El inventario sigue con la URL de
// Squarespace; la colección redirects lleva de ella al slug de ahora, y la delta tiene que
// seguir sabiendo de quién es cada página en vez de tomarla por una guía nueva.

const ACHIEVEMENT_OLD = 'movida-mazmorras-de-antao'
const ACHIEVEMENT_NEW = 'movida-mazmorras-de-antano'
const PAGE_OLD = 'movida-emote-sealar'
const PAGE_NEW = 'movida-emote-senalar'

const fixture = (name: string) =>
  readFileSync(path.join(__dirname, '../fixtures/squarespace', name), 'utf8')

function writeInventory(dir: string, pages: Record<string, string>) {
  mkdirSync(path.join(dir, 'raw', 'pages'), { recursive: true })
  const urls = Object.keys(pages)
    .map((slug) => `<url><loc>https://www.torrentearcano.com/${slug}</loc></url>`)
    .join('')
  writeFileSync(path.join(dir, 'raw', 'sitemap.xml'), `<urlset>${urls}</urlset>`)
  for (const [slug, html] of Object.entries(pages)) {
    writeFileSync(path.join(dir, 'raw', 'pages', `${slug}.html`), html)
  }
}

describe('pnpm import:delta con slugs cambiados', () => {
  let payload: Payload
  let root: string
  let previous: string
  let next: string
  let prose: LoadDeltaOptions['prose']

  async function cleanUp() {
    const own = { slug: { like: 'movida-' } }
    await payload.delete({ collection: 'quest-guides', where: own, overrideAccess: true })
    await payload.delete({ collection: 'achievement-pages', where: own, overrideAccess: true })
    await payload.delete({ collection: 'pages', where: own, overrideAccess: true })
    await payload.delete({
      collection: 'redirects',
      where: { from: { like: 'movida-' } },
      overrideAccess: true,
    })
  }

  beforeAll(async () => {
    payload = await startPayload()
    await cleanUp()
    prose = {
      htmlToLexical: await createHtmlToLexical(payload.config),
      mediaFor: async () => null,
      posterFor: async () => null,
    } as unknown as LoadDeltaOptions['prose']

    root = mkdtempSync(path.join(tmpdir(), 'ta-web-delta-movida-'))
    previous = path.join(root, 'anterior')
    next = path.join(root, 'nuevo')
    const achievement = fixture('logros/en-guardia.html')
    const page = fixture('seis-pies-bajo-tierra.html')
    writeInventory(previous, { [ACHIEVEMENT_OLD]: achievement, [PAGE_OLD]: page })
    // Torre cambia las dos en Squarespace.
    writeInventory(next, {
      [ACHIEVEMENT_OLD]: achievement.replace('</body>', '<p>Cambio de Torre.</p></body>'),
      [PAGE_OLD]: page.replace('</body>', '<p>Cambio de Torre.</p></body>'),
    })

    // Publicadas con el slug de Squarespace y después con el corregido: el hook deja la fila.
    const achievementPage = await payload.create({
      collection: 'achievement-pages',
      data: {
        name: 'Mazmorras de antaño',
        slug: ACHIEVEMENT_OLD,
        state: 'published',
        _status: 'published',
      },
      overrideAccess: true,
    })
    const sitePage = await payload.create({
      collection: 'pages',
      data: { title: 'Señalar', slug: PAGE_OLD, state: 'published', _status: 'published' },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'achievement-pages',
      id: achievementPage.id,
      data: { slug: ACHIEVEMENT_NEW, _status: 'published' },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'pages',
      id: sitePage.id,
      data: { slug: PAGE_NEW, _status: 'published' },
      overrideAccess: true,
    })
  }, 120_000)

  afterAll(async () => {
    await cleanUp()
    rmSync(root, { recursive: true, force: true })
    await payload.destroy()
  })

  const run = async () =>
    loadDelta(payload, {
      previous,
      next,
      deltas: await compareInventories(previous, next),
      apply: false,
      fetchImage: async () => {
        throw new Error('en seco no se descarga nada')
      },
      prose,
    })

  it('no toma por guías nuevas las páginas cuyo slug cambió aquí', async () => {
    const report = await run()
    expect(report.newGuides.map((guide) => guide.slug)).toEqual([])
  })

  it('una página suelta sigue siendo de su colección', async () => {
    const report = await run()
    expect(report.untreated).toContainEqual(
      expect.objectContaining({
        path: `/${PAGE_OLD}`,
        reason: expect.stringMatching(/^es de pages/),
      }),
    )
  })

  it('una página de logro sigue pasando por su prosa, leída con la URL de Squarespace', async () => {
    const report = await run()
    expect(report.untreated.map((item) => item.path)).not.toContain(`/${ACHIEVEMENT_OLD}`)
    expect(report.prose.map((item) => item.slug)).toEqual([ACHIEVEMENT_NEW])
  })
})
