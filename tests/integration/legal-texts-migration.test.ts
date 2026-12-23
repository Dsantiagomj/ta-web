import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import config from '@payload-config'
import { down, up } from '@/migrations/20261223_120000_legal_texts'
import { LEGAL_PAGES } from '@/lib/legal-texts/content'
import { colombiaDate } from '@/lib/legal-texts/plan'
import { publishLegalTexts } from '@/lib/legal-texts/publish'
import type { Page } from '@/payload-types'

import { createHtmlToLexical } from '../../scripts/import/rich-text'
import { parseHtml, releaseDom } from '../../scripts/import/squarespace/dom'

import { startPayload } from './payload'

// Los textos legales salen con el release: la migración cambia las dos páginas publicadas. Las
// páginas de prueba tienen la forma de las reales (el HTML publicado el 2026-12-23, con un
// nombre inventado de responsable).
const PRIVACY = 'politica-de-privacidad'
const COOKIES = 'politica-de-cookies'
const SLUGS = [PRIVACY, COOKIES]
// Las once de la noche en Colombia: en UTC y en Madrid ya es el día siguiente.
const NOW = new Date('2027-01-03T04:00:00.000Z')
const TODAY = '2 de enero de 2027'
const OLD_DATE = '14 de diciembre de 2026'

type Body = NonNullable<Page['body']>

let payload: Payload
let toLexical: Awaited<ReturnType<typeof createHtmlToLexical>>
const html: Record<string, string> = {}
const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }

beforeAll(async () => {
  payload = await startPayload()
  toLexical = await createHtmlToLexical(await config)
  for (const slug of SLUGS) {
    const file = path.join(import.meta.dirname, 'fixtures/legal-texts', `${slug}.html`)
    html[slug] = await readFile(file, 'utf8')
  }
})
const removePages = () =>
  payload.delete({ collection: 'pages', where: { slug: { in: SLUGS } }, overrideAccess: true })
beforeEach(async () => {
  await removePages()
  vi.clearAllMocks()
})
afterEach(removePages)
afterAll(async () => {
  await releaseDom()
  await payload.destroy()
})

/** El cuerpo de una página: cada tabla, en su bloque Tabla, y lo de en medio, en bloques de texto. */
function bodyOf(source: string): Body {
  return source
    .split(/(<table>[\s\S]*?<\/table>)/)
    .filter((part) => part.trim())
    .map((part) => {
      if (!part.startsWith('<table>')) return { blockType: 'richText', content: toLexical(part) }
      const [head, ...rows] = [...parseHtml(part).querySelectorAll('tr')].map((row) =>
        [...row.querySelectorAll('th, td')].map((cell) => cell.textContent ?? ''),
      )
      return {
        blockType: 'table',
        columns: head!.map((header) => ({ header, align: 'start' })),
        rows: rows.map((cells) => ({ cells: cells.map((text) => ({ text })) })),
      }
    }) as Body
}

type Edit = (source: string) => string
const same: Edit = (source) => source

async function createPage(slug: string, edit: Edit = same) {
  return payload.create({
    collection: 'pages',
    data: {
      title: slug === PRIVACY ? 'Política de privacidad' : 'Política de cookies',
      slug,
      state: 'published',
      body: bodyOf(edit(html[slug]!)),
      _status: 'published',
    },
    overrideAccess: true,
  })
}
async function createBoth(edits: Partial<Record<string, Edit>> = {}) {
  return {
    privacy: await createPage(PRIVACY, edits[PRIVACY]),
    cookies: await createPage(COOKIES, edits[COOKIES]),
  }
}

const run = (now = NOW) => publishLegalTexts({ db: payload.db.drizzle, logger, now })
const read = (id: number, draft = false) =>
  payload.findByID({ collection: 'pages', id, draft, depth: 0, overrideAccess: true })
const versionsOf = async (id: number) =>
  (
    await payload.findVersions({
      collection: 'pages',
      where: { parent: { equals: id } },
      sort: '-updatedAt',
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
  ).docs

/** Lo que ve quien lee la página: el cuerpo sin los id ni los campos vacíos. */
const content = (body: Page['body']) =>
  JSON.parse(
    JSON.stringify(body, (key, value) => (key === 'id' || value === null ? undefined : value)),
  ) as Body

/** Lo que tiene que quedar: lo de antes, con las piezas aprobadas cambiadas. */
function expected(slug: string, before: Page['body'], date = TODAY): Body {
  const page = LEGAL_PAGES.find((entry) => entry.slug === slug)!
  let text = JSON.stringify(content(before)).replace(OLD_DATE, date)
  for (const { find, replace } of page.paragraphs) text = text.replace(find, replace)
  const body = JSON.parse(text) as Body
  const tables = body.filter((block) => block.blockType === 'table')
  const changed = slug === PRIVACY ? [0, 2, 3, 4] : [0, 1]
  changed.forEach((index, position) => {
    tables[index]!.rows = page.tables[position]!.after.slice(1).map((cells) => ({
      cells: cells.map((cell) => ({ text: cell })),
    }))
  })
  return body
}
/** Todas las filas de estas páginas, para comprobar que no se ha escrito nada. */
const everything = async (...ids: number[]) =>
  JSON.stringify(await Promise.all(ids.flatMap((id) => [read(id), read(id, true), versionsOf(id)])))
const warned = () => logger.warn.mock.calls.flat().join('\n')

describe('textos legales con el release', () => {
  it('publica las dos páginas con la fecha del día en Colombia y sin tocar nada más', async () => {
    const { privacy, cookies } = await createBoth()

    await run()

    // Las columnas de las tablas nuevas son las de las viejas.
    for (const { slug, tables } of LEGAL_PAGES) {
      for (const { section, after } of tables) {
        const headers = after[0]!.map((header) => `<th>${header}</th>`).join('')
        expect(html[slug]!.split(`>${section}</h`)[1]!.split('</table>')[0]).toContain(headers)
      }
    }
    for (const before of [privacy, cookies]) {
      const after = await read(before.id)
      expect(content(after.body)).toEqual(expected(before.slug, before.body))
      const { body: _a, updatedAt, contentUpdatedAt, ...rest } = after
      const { body: _b, updatedAt: _u, contentUpdatedAt: _c, ...old } = before
      expect(rest).toEqual(old)
      expect(updatedAt).toBe(NOW.toISOString())
      // «Actualizado el…» arriba de la página, como si se publicara desde el panel.
      expect(contentUpdatedAt).toBe(NOW.toISOString())
    }
    // El enlace del párrafo que cambia sigue en su sitio.
    const paragraph = JSON.stringify((await read(cookies.id)).body)
    expect(paragraph).toContain('tu progreso y tu planificador se sincronizan con ella')
    expect(paragraph.split('/politica-de-privacidad').length).toBe(
      JSON.stringify(cookies.body).split('/politica-de-privacidad').length,
    )
    expect(logger.warn).not.toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('deja la versión anterior en el historial, y se puede volver a ella', async () => {
    const { privacy } = await createBoth()
    // Con la hora real: restaurar pone la suya, y debe quedar por delante.
    const now = new Date()
    const updated = expected(PRIVACY, privacy.body, colombiaDate(now))
    await run(now)

    const [latest, previous, ...older] = await versionsOf(privacy.id)
    expect(older).toEqual([])
    expect(latest!.version._status).toBe('published')
    expect(content(latest!.version.body)).toEqual(updated)
    expect(content(previous!.version.body)).toEqual(content(privacy.body))
    expect(content((await read(privacy.id, true)).body)).toEqual(updated)

    await payload.restoreVersion({ collection: 'pages', id: previous!.id, overrideAccess: true })
    expect(content((await read(privacy.id)).body)).toEqual(content(privacy.body))
    expect(content((await read(privacy.id, true)).body)).toEqual(content(privacy.body))
  })

  it('guarda la versión anterior aunque el historial no la tenga', async () => {
    const { privacy } = await createBoth()
    await payload.db.deleteVersions({
      collection: 'pages',
      where: { parent: { equals: privacy.id } },
    })

    await run()

    const versions = await versionsOf(privacy.id)
    expect(versions.map(({ version }) => content(version.body))).toEqual([
      expected(PRIVACY, privacy.body),
      content(privacy.body),
    ])
  })

  it('después se edita y se publica desde el panel como siempre', async () => {
    const { cookies } = await createBoth()
    await run()
    const { body } = await read(cookies.id)

    await payload.update({
      collection: 'pages',
      id: cookies.id,
      data: { body: body!.slice(0, 2), _status: 'published' },
      overrideAccess: true,
    })
    expect(content((await read(cookies.id)).body)).toEqual(content(body!.slice(0, 2)))
  })

  it('la segunda vez no hace nada', async () => {
    const { privacy, cookies } = await createBoth()
    await run()
    const first = await everything(privacy.id, cookies.id)

    await run(new Date('2027-02-01T12:00:00.000Z'))

    expect(await everything(privacy.id, cookies.id)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('sin las páginas no hace nada ni avisa', async () => {
    await run()
    expect(logger.warn).not.toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it.each<[string, Partial<Record<string, Edit>>, string]>([
    [
      'una celda de una tabla',
      { [PRIVACY]: (source) => source.replace('Identificarte y escribirte', 'Identificarte') },
      'la tabla de «Si creas una cuenta» no es la que se publicó',
    ],
    [
      'la fecha',
      { [COOKIES]: (source) => source.replace(OLD_DATE, '20 de diciembre de 2026') },
      'ya es nueva la línea «Última actualización»',
    ],
    [
      'el párrafo',
      { [COOKIES]: (source) => source.replace('Estos datos se guardan', 'Esto se guarda') },
      'en «Almacenamiento del navegador» no está el párrafo que se publicó',
    ],
    [
      'el encabezado de un apartado',
      { [PRIVACY]: (source) => source.replace('4. Quién recibe', '4. Quiénes reciben') },
      'no está el apartado «4. Quién recibe tus datos»',
    ],
    [
      'la línea de la fecha',
      { [COOKIES]: (source) => source.replace('Última actualización', 'Actualizada') },
      'no está la línea «Última actualización»',
    ],
    [
      'el formato de la fecha',
      { [COOKIES]: (source) => source.replace(OLD_DATE, '14/12/2026') },
      'la línea «Última actualización» no es la que se publicó',
    ],
    [
      'un apartado, con dos tablas',
      { [COOKIES]: (source) => source.replace(/<table>[\s\S]*?<\/table>/, '$&$&') },
      'hay 2 tablas en «Cookies técnicas y de preferencias» y se esperaba una',
    ],
  ])('si Torre cambió %s, no toca ninguna de las dos y lo avisa', async (_, edits, place) => {
    const { privacy, cookies } = await createBoth(edits)
    const before = await everything(privacy.id, cookies.id)

    await run()

    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain(place)
  })

  // Dev guarda la versión de noviembre: sin tablas y con otros apartados.
  it('con una versión anterior de la página, dice qué falta y de cuándo es', async () => {
    const older: Edit = (source) =>
      source
        .replace(OLD_DATE, '18 de noviembre de 2026')
        .replace(/<table>[\s\S]*?<\/table>/g, '')
        .replace('>Almacenamiento del navegador</h', '>Almacenamiento local</h')
    const { privacy, cookies } = await createBoth({ [COOKIES]: older })
    const before = await everything(privacy.id, cookies.id)

    await run()

    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(logger.warn.mock.calls[0]).toEqual([
      'Textos legales: politica-de-cookies: no está el apartado «Almacenamiento del navegador»; ' +
        'no hay ninguna tabla en «Cookies técnicas y de preferencias»; ' +
        'su fecha es «18 de noviembre de 2026»',
    ])
  })

  it('si Torre cambió otra parte, conserva su cambio', async () => {
    const edit: Edit = (source) => source.replace('11. Enlaces externos', '11. Otros sitios')
    const { privacy } = await createBoth({ [PRIVACY]: edit })
    await run()
    const { body } = await read(privacy.id)
    expect(JSON.stringify(body)).toContain('11. Otros sitios')
    expect(content(body)).toEqual(expected(PRIVACY, privacy.body))
  })

  it('con un bloque que no conoce, no toca nada y lo avisa', async () => {
    const { privacy, cookies } = await createBoth()
    await payload.update({
      collection: 'pages',
      id: privacy.id,
      data: {
        body: [
          ...privacy.body!,
          { blockType: 'callout', variant: 'tip', content: toLexical('<p>Un consejo</p>') },
        ],
        _status: 'published',
      },
      overrideAccess: true,
    })
    const before = await everything(privacy.id, cookies.id)
    await run()
    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain(PRIVACY)
  })

  it('si falta una de las dos, no toca la otra y lo avisa', async () => {
    const privacy = await createPage(PRIVACY)
    const before = await everything(privacy.id)
    await run()
    expect(await everything(privacy.id)).toBe(before)
    expect(warned()).toContain(COOKIES)
  })

  it('si alguien ya puso los textos nuevos en una sola, no toca la otra y lo avisa', async () => {
    const { privacy, cookies } = await createBoth()
    await run()
    const [, previous] = await versionsOf(cookies.id)
    await payload.restoreVersion({ collection: 'pages', id: previous!.id, overrideAccess: true })
    const before = await everything(privacy.id, cookies.id)

    await run()

    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain('solo una de las dos')
  })

  it('si una está sin publicar, no la publica ni toca la otra', async () => {
    const { privacy, cookies } = await createBoth()
    await payload.update({
      collection: 'pages',
      id: cookies.id,
      data: { _status: 'draft' },
      overrideAccess: true,
    })
    await payload.db.drizzle.execute(
      sql`UPDATE pages SET _status = 'draft' WHERE id = ${cookies.id}`,
    )
    const before = await everything(privacy.id, cookies.id)
    await run()
    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain(COOKIES)
  })

  describe('con un borrador encima', () => {
    const saveDraft = async (page: Page, edit: Edit) =>
      payload.update({
        collection: 'pages',
        id: page.id,
        data: { title: 'Título en borrador', body: bodyOf(edit(html[page.slug]!)) },
        draft: true,
        overrideAccess: true,
      })

    it('no lo publica ni lo pierde, y le pone también los textos nuevos', async () => {
      const { privacy } = await createBoth()
      const draft = await saveDraft(privacy, (source) =>
        source.replace('11. Enlaces externos', '11. En borrador'),
      )

      await run()

      const published = await read(privacy.id)
      expect(published.title).toBe('Política de privacidad')
      expect(content(published.body)).toEqual(expected(PRIVACY, privacy.body))
      const after = await read(privacy.id, true)
      expect(after.title).toBe('Título en borrador')
      expect(after._status).toBe('draft')
      expect(content(after.body)).toEqual(expected(PRIVACY, draft.body))
      // El panel cuenta como «cambios sin publicar» los borradores más nuevos que lo publicado.
      const versions = await versionsOf(privacy.id)
      expect(versions.map(({ version }) => version._status)).toEqual([
        'draft',
        'published',
        'published',
      ])
      expect(versions.filter(({ latest }) => latest).map(({ id }) => id)).toEqual([versions[0]!.id])
      expect(new Date(versions[0]!.updatedAt).getTime()).toBeGreaterThan(
        new Date(published.updatedAt).getTime(),
      )
    })

    it('si el borrador cambia una de esas tablas, lo deja como está y lo avisa', async () => {
      const { privacy } = await createBoth()
      const draft = await saveDraft(privacy, (source) =>
        source.replace('Identificarte y escribirte', 'Identificarte'),
      )

      await run()

      expect(content((await read(privacy.id)).body)).toEqual(expected(PRIVACY, privacy.body))
      const after = await read(privacy.id, true)
      expect(after.title).toBe('Título en borrador')
      expect(content(after.body)).toEqual(content(draft.body))
      expect(warned()).toContain('borrador')
    })
  })

  it('un fallo de la base no deja nada a medias ni tumba el release', async () => {
    const { privacy, cookies } = await createBoth()
    const before = await everything(privacy.id, cookies.id)
    const db = payload.db.drizzle
    await db.execute(sql`
      CREATE FUNCTION prueba_falla() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN IF NEW.version_slug = 'politica-de-cookies' THEN RAISE EXCEPTION 'fallo de prueba'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER prueba_falla BEFORE INSERT ON _pages_v FOR EACH ROW EXECUTE FUNCTION prueba_falla();`)
    try {
      await db.transaction(async (tx) => {
        await publishLegalTexts({ db: tx, logger, now: NOW })
        // La transacción de la migración sigue viva: Payload todavía anota que corrió.
        await tx.execute(sql`SELECT 1`)
      })
    } finally {
      await db.execute(sql`DROP TRIGGER prueba_falla ON _pages_v; DROP FUNCTION prueba_falla();`)
    }
    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(logger.error).toHaveBeenCalledOnce()
  })

  it('sigue funcionando cuando una migración posterior añade columnas', async () => {
    const { privacy } = await createBoth()
    const tables = ['pages', '_pages_v', 'pages_blocks_table_rows', '_pages_v_blocks_rich_text']
    const each = (change: string) =>
      payload.db.drizzle.execute(
        sql.raw(tables.map((table) => `ALTER TABLE "${table}" ${change};`).join('\n')),
      )
    await each(`ADD COLUMN futura varchar NOT NULL DEFAULT 'x'`)
    try {
      await run()
    } finally {
      await each('DROP COLUMN futura')
    }
    expect(content((await read(privacy.id)).body)).toEqual(expected(PRIVACY, privacy.body))
  })

  it('la migración publica al subir, y al bajar no toca las páginas', async () => {
    const { cookies } = await createBoth()
    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await up(args)
    const after = await read(cookies.id)
    expect(JSON.stringify(after.body)).toContain('tu planificador')
    await down(args)
    expect(await read(cookies.id)).toEqual(after)
  })
})
