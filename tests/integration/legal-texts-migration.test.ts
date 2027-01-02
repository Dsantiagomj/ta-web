import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import config from '@payload-config'
import { down, up } from '@/migrations/20261223_120000_legal_texts'
import { up as upBoard } from '@/migrations/20261223_184500_legal_texts_board'
import { up as upReports } from '@/migrations/20261224_000500_legal_texts_board_reports'
import { up as upTrades } from '@/migrations/20261224_001500_legal_texts_trades'
import { up as upGames } from '@/migrations/20261224_181000_legal_texts_games'
import { up as upChecklist } from '@/migrations/20261227_000500_legal_texts_checklist_settings'
import { up as upChecklistRow } from '@/migrations/20261227_013000_legal_texts_checklist_settings_row'
import { up as upAlmanax } from '@/migrations/20261229_120000_legal_texts_almanax'
import { up as upAlmanaxRow } from '@/migrations/20261229_173000_legal_texts_almanax_row'
import { up as upSharedUntil } from '@/migrations/20261229_210000_legal_texts_shared_until'
import { up as upDofusWay } from '@/migrations/20261230_020000_legal_texts_dofus_way'
import { up as upSupport } from '@/migrations/20261230_150000_legal_texts_support'
import { up as upSupportMinimum } from '@/migrations/20261230_200000_legal_texts_support_minimum'
import { up as upSupportTiers } from '@/migrations/20270102_170000_legal_texts_support_tiers'
import { up as upNewsSeen } from '@/migrations/20270101_190000_legal_texts_news_seen'
import { up as upOverlay } from '@/migrations/20261226_194500_legal_texts_overlay_settings'
import { ALMANAX_TEXTS } from '@/lib/legal-texts/almanax'
import { ALMANAX_ROW_TEXTS } from '@/lib/legal-texts/almanax-row'
import { BOARD_TEXTS } from '@/lib/legal-texts/board'
import { BOARD_REPORTS_TEXTS } from '@/lib/legal-texts/board-reports'
import { CHECKLIST_SETTINGS_TEXTS } from '@/lib/legal-texts/checklist-settings'
import { CHECKLIST_SETTINGS_ROW_TEXTS } from '@/lib/legal-texts/checklist-settings-row'
import { LEGAL_PAGES, LEGAL_TEXTS } from '@/lib/legal-texts/content'
import { GAMES_TEXTS } from '@/lib/legal-texts/games'
import { OVERLAY_SETTINGS_TEXTS } from '@/lib/legal-texts/overlay-settings'
import { colombiaDate } from '@/lib/legal-texts/plan'
import { publishLegalTexts } from '@/lib/legal-texts/publish'
import { DOFUS_WAY_TEXTS } from '@/lib/legal-texts/dofus-way'
import { NEWS_SEEN_TEXTS } from '@/lib/legal-texts/news-seen'
import { SHARED_UNTIL_TEXTS } from '@/lib/legal-texts/shared-until'
import { SUPPORT_TERMS, SUPPORT_TEXTS } from '@/lib/legal-texts/support'
import { SUPPORT_MINIMUM_TERMS } from '@/lib/legal-texts/support-minimum'
import { SUPPORT_TIERS_TERMS } from '@/lib/legal-texts/support-tiers'
import { TRADES_TEXTS } from '@/lib/legal-texts/trades'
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
const TERMS = 'terminos'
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
  payload.delete({
    collection: 'pages',
    where: { slug: { in: [...SLUGS, TERMS] } },
    overrideAccess: true,
  })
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

const run = (now = NOW) =>
  publishLegalTexts({ db: payload.db.drizzle, logger, now, texts: LEGAL_TEXTS })
const read = (id: number, draft = false) =>
  payload.findByID({ collection: 'pages', id, draft, depth: 0, overrideAccess: true })
const versionsOf = async (id: number) =>
  (
    await payload.findVersions({
      collection: 'pages',
      where: { parent: { equals: id } },
      // Varias versiones comparten fecha: sin desempate, Postgres las da en cualquier orden.
      sort: ['-updatedAt', '-id'],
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
        await publishLegalTexts({ db: tx, logger, now: NOW, texts: LEGAL_TEXTS })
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

// El tablero de anuncios, sobre lo que publicó la migración anterior el 23 de diciembre de 2026:
// lo que se ve hoy en las dos páginas.
describe('los textos del tablero', () => {
  const PUBLISHED = '23 de diciembre de 2026'
  const SAME_DAY = new Date('2026-12-23T22:00:00.000Z')
  /** Lo que aprobó el dueño, escrito aparte de lo que publica la migración. */
  const SECTION = `<h3>Si usas el tablero de anuncios</h3>
<p>Los <strong>anuncios</strong> los puede leer cualquiera que haya iniciado sesión. Muestran tu personaje: su nombre, su clase, su nivel y su servidor. No mostramos nunca tu correo ni el nombre de tu cuenta.</p>
<p>Una <strong>conversación</strong> la leen quien publicó el anuncio y todas las personas que respondieron, no solo aquella a la que contestas. Un mensaje enviado no se puede borrar suelto: se borra con el anuncio o con tu cuenta, o si lo borra un moderador.</p>
<p>Los moderadores no leen las conversaciones. Solo ven lo que alguien reporta y, si es un mensaje, los dos anteriores y los dos siguientes, sin saber quién lo reportó. Tres reportes ocultan un anuncio o un mensaje hasta que un moderador lo revisa. Si bloqueas a alguien, no se lo decimos.</p>
<p>No compartas en el tablero tu contraseña ni datos personales, tuyos o de otras personas: teléfono, dirección, redes o lugar de estudio o trabajo.</p>
`
  const MINORS = `<p>En el tablero de anuncios se escriben miembros que no se conocen, y algunos pueden ser menores. Si alguien te incomoda o te pide datos personales, repórtalo y bloquéalo desde el menú de su mensaje.</p>
`
  const PANEL = '<h3>Panel de administración</h3>'
  const SECURITY = '<h2>10. Seguridad</h2>'

  /** Las dos páginas como están publicadas, con lo que Torre haya cambiado en ellas. */
  async function published(edits: Partial<Record<string, Edit>> = {}) {
    const pages = await createBoth(edits)
    await run(new Date('2026-12-23T12:50:00.000Z'))
    vi.clearAllMocks()
    return { privacy: await read(pages.privacy.id), cookies: await read(pages.cookies.id) }
  }
  const publish = (now = NOW) =>
    publishLegalTexts({ db: payload.db.drizzle, logger, now, texts: BOARD_TEXTS })

  /** El texto con lo nuevo en su sitio, y las tablas nuevas. */
  function withBoard(slug: string, date: string, edit: Edit = same): Body {
    const source = edit(html[slug]!)
      .replace(OLD_DATE, date)
      .replace(PANEL, SECTION + PANEL)
      .replace(SECURITY, MINORS + SECURITY)
      .replace('moderadores de comentarios son', 'moderadores de los comentarios y del tablero son')
      .replace(
        'tu progreso se sincroniza con ella',
        'tu progreso y tu planificador se sincronizan con ella',
      )
    const body = content(bodyOf(source)).map((block) =>
      block.blockType === 'table' ? { ...block, rowHeaders: false } : block,
    )
    const tables = body.filter((block) => block.blockType === 'table')
    const page = (texts: typeof BOARD_TEXTS) => texts.pages.find((entry) => entry.slug === slug)!
    const after = (section: string) =>
      [...page(BOARD_TEXTS).tables, ...page(LEGAL_TEXTS).tables].find(
        (table) => table.section === section,
      )?.after
    const order =
      slug === PRIVACY
        ? [
            'Si creas una cuenta',
            '3. Para qué usamos los datos y con qué base legal',
            '4. Quién recibe tus datos',
            '6. Cuánto tiempo los conservamos',
            '8. Cookies y almacenamiento del navegador',
          ]
        : ['Cookies técnicas y de preferencias', 'Almacenamiento del navegador']
    order.forEach((section, index) => {
      tables[index]!.rows = after(section)!
        .slice(1)
        .map((cells) => ({ cells: cells.map((text) => ({ text })) }))
    })
    return body
  }

  it.each([
    ['otro día', NOW, TODAY],
    ['el mismo día', SAME_DAY, PUBLISHED],
  ])('salen %s, cada cosa en su sitio y con la fecha', async (_, now, date) => {
    const { privacy, cookies } = await published()

    await publish(now)

    for (const page of [privacy, cookies]) {
      const after = await read(page.id)
      expect(content(after.body)).toEqual(withBoard(page.slug, date))
      expect(after.contentUpdatedAt).toBe(now.toISOString())
      const versions = await versionsOf(page.id)
      const latest = versions.filter((version) => version.latest)
      expect(latest.map(({ version }) => content(version.body))).toEqual([content(after.body)])
      expect(versions.map(({ version }) => content(version.body))).toContainEqual(
        content(page.body),
      )
    }
    expect(logger.info).toHaveBeenCalledWith(
      `Textos legales: publicadas las dos páginas, con fecha del ${date}.`,
    )
    expect(logger.warn).not.toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it.each([
    ['otro día', NOW],
    ['el mismo día', SAME_DAY],
  ])('publicados %s, la segunda vez no hace nada', async (_, now) => {
    const { privacy, cookies } = await published()
    await publish(now)
    const first = await everything(privacy.id, cookies.id)
    vi.clearAllMocks()

    await publish(new Date('2027-02-01T12:00:00.000Z'))

    expect(await everything(privacy.id, cookies.id)).toBe(first)
    expect(logger.info).toHaveBeenCalledWith('Textos legales: las dos páginas ya los tienen.')
    expect(logger.warn).not.toHaveBeenCalled()
  })

  const minors = 'delante de «10. Seguridad» no está lo que se publicó'
  const panel = 'delante de «Panel de administración» no está lo que se publicó'
  it.each<[string, Edit, string]>([
    ['el párrafo de antes', (source) => source.replace('madre, padre', 'padre, madre'), minors],
    [
      'el sitio, con otro párrafo',
      (source) => source.replace(PANEL, `<p>Otro.</p>${PANEL}`),
      panel,
    ],
    [
      'eso mismo, con sus palabras',
      (source) =>
        source.replace(PANEL, `<h3>Si usas el tablero de anuncios</h3><p>A mi manera.</p>${PANEL}`),
      panel,
    ],
    [
      'eso mismo, en otro sitio',
      (source) => source.replace('<h2>3. Para qué', `${SECTION}<h2>3. Para qué`),
      panel,
    ],
    [
      'el encabezado de después',
      (source) => source.replace(SECURITY, '<h2>10. Cómo los cuidamos</h2>'),
      'no está el apartado «10. Seguridad»',
    ],
    [
      'una tabla que no había cambiado',
      (source) => source.replace('Publicar tus comentarios en la guía', 'Publicar comentarios'),
      'la tabla de «3. Para qué usamos los datos y con qué base legal» no es la que se publicó',
    ],
    [
      'solo una parte de lo nuevo',
      (source) => source.replace(SECURITY, MINORS + SECURITY),
      'está a medias',
    ],
  ])('si Torre cambió %s, no toca ninguna de las dos y lo avisa', async (_, edit, place) => {
    const { privacy, cookies } = await published({ [PRIVACY]: edit })
    const before = await everything(privacy.id, cookies.id)

    await publish()

    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain(place)
    expect(warned()).toContain('no se ha cambiado ninguna de las dos páginas')
  })

  it('sobre una versión anterior, no toca nada y lo avisa', async () => {
    const { privacy, cookies } = await createBoth()
    const before = await everything(privacy.id, cookies.id)
    await publish()
    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain('la tabla de «Si creas una cuenta» no es la que se publicó')
  })

  it('un borrador encima sigue sin publicar, y lleva también lo nuevo', async () => {
    const { privacy } = await published()
    const draftEdit: Edit = (source) => source.replace('11. Enlaces externos', '11. En borrador')
    await payload.update({
      collection: 'pages',
      id: privacy.id,
      data: {
        body: JSON.parse(draftEdit(JSON.stringify(privacy.body))) as Body,
      },
      draft: true,
      overrideAccess: true,
    })

    await publish()

    expect(content((await read(privacy.id)).body)).toEqual(withBoard(PRIVACY, TODAY))
    const draft = await read(privacy.id, true)
    expect(draft._status).toBe('draft')
    expect(content(draft.body)).toEqual(withBoard(PRIVACY, TODAY, draftEdit))
  })

  it('la migración los publica después de la anterior', async () => {
    const { privacy } = await published()
    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upBoard(args)
    expect(content((await read(privacy.id)).body)).toEqual(
      withBoard(PRIVACY, colombiaDate(new Date())),
    )
  })
})

// Quién puede saber quién reportó en el tablero: una frase de la privacidad, sobre lo que publicó la
// migración del tablero. La de cookies no cambia.
describe('lo que se dice de los reportes del tablero', () => {
  const OLD = 'los dos siguientes, sin saber quién lo reportó. Tres reportes'
  /** Lo que se aprobó, escrito aparte de lo que publica la migración. */
  const NEW =
    'los dos siguientes. No les decimos quién lo reportó, pero en una conversación de dos personas pueden deducirlo. Tres reportes'

  /** Las dos páginas con lo del tablero ya publicado. */
  async function published() {
    const pages = await createBoth()
    for (const [iso, texts] of [
      ['2026-12-23T12:50:00.000Z', LEGAL_TEXTS],
      ['2026-12-23T22:00:00.000Z', BOARD_TEXTS],
    ] as const) {
      await publishLegalTexts({ db: payload.db.drizzle, logger, now: new Date(iso), texts })
    }
    vi.clearAllMocks()
    return { privacy: await read(pages.privacy.id), cookies: await read(pages.cookies.id) }
  }
  const publish = (now = NOW) =>
    publishLegalTexts({ db: payload.db.drizzle, logger, now, texts: BOARD_REPORTS_TEXTS })
  const edited = (body: Page['body'], date = TODAY) => {
    const before = JSON.stringify(content(body))
    expect(before).toContain(OLD)
    return JSON.parse(before.replace(OLD, NEW).replace('23 de diciembre de 2026', date)) as unknown
  }

  it('cambia esa frase y la fecha, y nada más; la segunda vez no hace nada', async () => {
    const { privacy, cookies } = await published()

    await publish()

    expect(content((await read(privacy.id)).body)).toEqual(edited(privacy.body))
    expect(await read(cookies.id)).toEqual(cookies)
    expect(logger.info).toHaveBeenCalledWith(
      `Textos legales: publicada la página, con fecha del ${TODAY}.`,
    )

    const first = await everything(privacy.id, cookies.id)
    await publish(new Date('2027-02-01T12:00:00.000Z'))
    expect(await everything(privacy.id, cookies.id)).toBe(first)
    expect(logger.info).toHaveBeenLastCalledWith('Textos legales: la página ya los tiene.')
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('si Torre cambió ese párrafo, no la toca y lo avisa', async () => {
    const { privacy, cookies } = await published()
    await payload.update({
      collection: 'pages',
      id: privacy.id,
      data: {
        body: JSON.parse(
          JSON.stringify(privacy.body).replace('Tres reportes ocultan un anuncio', 'Tres ocultan'),
        ) as Body,
        _status: 'published',
      },
      overrideAccess: true,
    })
    const before = await everything(privacy.id, cookies.id)

    await publish()

    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain('en «Si usas el tablero de anuncios» no está el párrafo')
    expect(warned()).toContain('no se ha cambiado la página')
  })

  it('la migración la publica después de la del tablero', async () => {
    const { privacy } = await published()
    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upReports(args)
    expect(content((await read(privacy.id)).body)).toEqual(
      edited(privacy.body, colombiaDate(new Date())),
    )
  })
})

// El intercambio de almas, sobre lo que publicaron las dos migraciones del tablero.
describe('los textos de los intercambios', () => {
  /** Lo que aprobó el dueño, escrito aparte de lo que publica la migración. */
  const SECTION = `<h3>Si cambias almas</h3>
<p>Cambiar almas es opcional. Mientras no ofrezcas tus repetidas, no sales en la lista de nadie.</p>
<p>Si las <strong>ofreces</strong>, quienes tienen cuenta y un personaje en tu mismo servidor ven el nombre, la clase y el servidor de tu personaje, qué almas repetidas das y cuántas, <strong>qué almas te faltan</strong> de las que esa persona tiene repetidas, y si entraste hoy o esta semana. No mostramos nunca tu correo ni el nombre de tu cuenta. Puedes dejar de ofrecerlas cuando quieras. Si pasas 14 días sin entrar, dejas de salir hasta que vuelvas.</p>
<p>Un <strong>intercambio</strong> y su conversación los leen solo las dos personas que lo hacen. Si ofreces un cambio a alguien, esa persona ve tu personaje y las almas que propones, aunque no publiques tus repetidas. Un mensaje enviado no se puede borrar suelto: se borra con el intercambio o con tu cuenta, o si lo borra un moderador.</p>
<p>Cuando confirmas un cambio, actualizamos las almas de tu lista del Ocre. Guardamos cuántas tenías antes para que puedas deshacerlo.</p>
<p>Los moderadores no leen las conversaciones. Si alguien reporta un mensaje, ven ese mensaje, los dos anteriores y los dos siguientes. Si reporta a una persona, ven los últimos cuatro mensajes. No les decimos quién hizo el reporte, pero en un intercambio, al ser solo dos personas, pueden deducirlo. Si bloqueas a alguien, no se lo decimos.</p>
<p>No compartas en una conversación tu contraseña ni datos personales, tuyos o de otras personas.</p>
`
  /** Lo que cambia en una frase o en una celda, de una página o de la otra. */
  const CHANGED: [string, string][] = [
    [
      'de los comentarios y del tablero son',
      'de los comentarios, del tablero y de los intercambios son',
    ],
    [
      'En el tablero de anuncios se escriben',
      'En el tablero de anuncios y en los intercambios de almas se escriben',
    ],
    ['si usas el tablero, decir', 'si usas el tablero o cambias almas, decir'],
    [
      'Personas que bloqueas en el tablero y la fecha',
      'Personas que bloqueas en el tablero o en un intercambio y la fecha',
    ],
    ['un anuncio o un mensaje: cuál', 'un anuncio, un mensaje o una persona: cuál'],
    [
      '"Moderar los comentarios y el tablero"',
      '"Moderar los comentarios, el tablero y los intercambios"',
    ],
    [
      'Moderar los comentarios y el tablero:',
      'Moderar los comentarios, el tablero y los intercambios:',
    ],
    [
      'para comentar y para publicar y responder en el tablero, si',
      'para comentar, para publicar y responder en el tablero y para cambiar almas, si',
    ],
    [
      'para comentar y para publicar y responder en el tablero, y',
      'para comentar, para publicar y responder en el tablero y para cambiar almas, y',
    ],
    [
      'mensajes del tablero, aunque',
      'mensajes del tablero y tus intercambios con su conversación, aunque',
    ],
    ['"Personas que bloqueas en el tablero"', '"Personas que bloqueas"'],
    ['solo si escribes en el tablero"', 'solo si escribes en el tablero o en un intercambio"'],
    [
      'Solo si escribes en el tablero de anuncios.',
      'Solo si escribes en el tablero de anuncios o en un intercambio.',
    ],
  ]
  /** Las filas nuevas de cada tabla, detrás de la que se dice. */
  const ADDED: Record<string, [after: string, count: number][]> = {
    [PRIVACY]: [
      ['Conversaciones del tablero en las que estás y cuándo leíste cada una por última vez', 4],
      ['Publicar tus anuncios del tablero y hacer llegar tus mensajes', 1],
      ['Anuncios y mensajes del tablero reportados', 3],
      ['ta-web:tablero-aviso', 2],
    ],
    [COOKIES]: [['ta-web:tablero-aviso', 2]],
  }

  /**
   * Las dos páginas con lo del tablero ya publicado. Lo de los reportes sale en `reportsAt`, solo en
   * la privacidad: desde ahí cada página lleva una fecha.
   */
  async function published(reportsAt = '2026-12-24T12:00:00.000Z') {
    const pages = await createBoth()
    const at = (iso: string, texts: typeof BOARD_TEXTS) =>
      publishLegalTexts({ db: payload.db.drizzle, logger, now: new Date(iso), texts })
    await at('2026-12-23T12:50:00.000Z', LEGAL_TEXTS)
    await at('2026-12-23T22:00:00.000Z', BOARD_TEXTS)
    await at(reportsAt, BOARD_REPORTS_TEXTS)
    vi.clearAllMocks()
    return { privacy: await read(pages.privacy.id), cookies: await read(pages.cookies.id) }
  }
  const publish = (now = NOW) =>
    publishLegalTexts({ db: payload.db.drizzle, logger, now, texts: TRADES_TEXTS })
  /** El texto seguido, con una línea por párrafo, por título y por fila. */
  const lines = (body: Page['body']): string[] => {
    const text = (node: { text?: string; children?: object[] }): string =>
      node.text ?? (node.children ?? []).map(text).join('')
    return content(body).flatMap((block) =>
      block.blockType === 'table'
        ? block.rows!.map(({ cells }) => JSON.stringify(cells!.map((cell) => cell.text)))
        : (block as { content: { root: { children: object[] } } }).content.root.children.map(text),
    )
  }

  it.each([
    ['días después de lo de los reportes', undefined],
    ['justo después, en el mismo release', NOW.toISOString()],
  ])('salen con cada cosa en su sitio y sin tocar nada más: %s', async (_, reportsAt) => {
    const { privacy, cookies } = await published(reportsAt)
    expect(JSON.stringify(privacy.body)).toContain('No les decimos quién lo reportó')
    expect(JSON.stringify(cookies.body)).toContain('23 de diciembre de 2026')

    await publish()

    for (const page of [privacy, cookies]) {
      const changed = lines(page.body).map((line) =>
        CHANGED.reduce(
          (now, [from, to]) => now.replace(from, to),
          line.replace(/^(Última actualización: ).*/, `$1${TODAY}`),
        ),
      )
      const after = lines((await read(page.id)).body)
      const rest = [...after]
      for (const [row, count] of ADDED[page.slug]!) {
        const at = rest.findIndex((line) => line.startsWith(`["${row}"`))
        expect(at).toBeGreaterThan(-1)
        expect(rest.splice(at + 1, count)).toHaveLength(count)
      }
      if (page.slug === PRIVACY) {
        const section = lines(bodyOf(SECTION))
        const at = rest.indexOf(section[0]!)
        expect(rest[at + section.length]).toBe('Panel de administración')
        expect(rest.splice(at, section.length)).toEqual(section)
      }
      expect(rest).toEqual(changed)
      expect(rest).not.toEqual(lines(page.body))
    }
    const bold = JSON.stringify((await read(privacy.id)).body).match(
      /\{[^{}]*"format":1\b[^{}]*\}/g,
    )
    expect(bold!.join()).toContain('qué almas te faltan')
    expect(logger.warn).not.toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('la segunda vez no hace nada', async () => {
    const { privacy, cookies } = await published()
    await publish()
    const first = await everything(privacy.id, cookies.id)
    await publish(new Date('2027-02-01T12:00:00.000Z'))
    expect(await everything(privacy.id, cookies.id)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('si Torre cambió una de esas tablas, no toca ninguna de las dos y lo avisa', async () => {
    const { privacy, cookies } = await published()
    await payload.update({
      collection: 'pages',
      id: privacy.id,
      data: {
        body: JSON.parse(
          JSON.stringify(privacy.body).replace('Dejarte deshacer una', 'Deshacer una'),
        ) as Body,
        _status: 'published',
      },
      overrideAccess: true,
    })
    const before = await everything(privacy.id, cookies.id)
    await publish()
    expect(await everything(privacy.id, cookies.id)).toBe(before)
    expect(warned()).toContain('la tabla de «Si creas una cuenta» no es la que se publicó')
  })

  it('la migración los publica después de la de los reportes', async () => {
    const { cookies } = await published()
    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upTrades(args)
    expect(JSON.stringify((await read(cookies.id)).body)).toContain(
      'ta-web:tablero-intercambios-vuelta (almacenamiento de la pestaña)',
    )
  })
})

describe('los textos de los juegos', () => {
  it('añaden sus filas a las dos páginas y el apartado del reto, con todo lo demás ya publicado, y solo una vez', async () => {
    const pages = await createBoth()
    // Los del tablero parten de la fecha del 23: cada uno, el día que salió.
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    expect(logger.warn).not.toHaveBeenCalled()
    vi.clearAllMocks()
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = (page: Page) =>
      content(page.body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text))
    const before = await Promise.all(ids.map((id) => read(id)))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upGames(args)

    const added = [
      [
        /^Retos diarios de los juegos: /,
        /^Guardar tus retos diarios/,
        /^Retos diarios de los juegos$/,
        /^ta-web:juegos$/,
      ],
      [/^ta-web:juegos$/],
    ]
    for (const [index, id] of ids.entries()) {
      const old = new Set(rowsOf(before[index]!).map((row) => JSON.stringify(row)))
      const rows = rowsOf(await read(id))
      const fresh = rows.filter((row) => !old.has(JSON.stringify(row)))
      expect(fresh).toHaveLength(added[index]!.length)
      for (const [at, name] of added[index]!.entries()) expect(fresh[at]![0]).toMatch(name)
      expect(rows.filter((row) => !fresh.includes(row))).toEqual(rowsOf(before[index]!))
    }
    const privacy = JSON.stringify((await read(ids[0]!)).body)
    const [trades, challenge, panel] = [
      'Si cambias almas',
      'Si juegas al reto del día',
      'Panel de administración',
    ].map((heading) => privacy.indexOf(heading))
    expect(challenge).toBeGreaterThan(trades!)
    expect(panel).toBeGreaterThan(challenge!)

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: GAMES_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('los textos de los ajustes de «Encima del juego»', () => {
  it('cambian su fila en las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upOverlay(args)

    for (const [index, id] of ids.entries()) {
      const rows = await rowsOf(id)
      expect(rows).toHaveLength(before[index]!.length)
      const changed = rows.filter((row, at) => row.join() !== before[index]![at]!.join())
      expect(changed).toHaveLength(1)
      expect(changed[0]![0]).toMatch(/^ta-encima-ajustes, ta-encima:tamano y /)
      expect(changed[0]!.join()).toContain('cómo quieres ver la ventana')
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: OVERLAY_SETTINGS_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('los textos de los ajustes de las checklists', () => {
  it('añaden una fila a las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upChecklist(args)

    for (const [index, id] of ids.entries()) {
      const rows = await rowsOf(id)
      const at = rows.findIndex(([key]) => key === 'ta-web:checklist-settings')
      expect(rows[at - 1]![0]).toMatch(/^ta-encima-ajustes, /)
      expect(rows[at]!.join()).toContain('cómo quieres usar las checklists')
      expect(rows.filter((_, i) => i !== at)).toEqual(before[index])
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: CHECKLIST_SETTINGS_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('la fila corregida de los ajustes de las checklists', () => {
  it('cambia esa fila en las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
      ['2026-12-26', CHECKLIST_SETTINGS_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upChecklistRow(args)

    const [privacy, cookies] = await Promise.all(ids.map(rowsOf))
    const row = (rows: string[][]) => rows.find(([key]) => key === 'ta-web:checklist-settings')!
    expect(row(privacy!)).toEqual([
      'ta-web:checklist-settings',
      'Almacenamiento local, solo si cambias los ajustes de una checklist, su filtro de pasos o «Ocultar las que tengo» en la del Dofus Ocre',
      'Recordar cómo quieres usar las checklists (qué paso se abre, qué se enseña en la lista y en cada paso, y el tamaño de la letra)',
      'Hasta que lo borres o cierres sesión',
    ])
    expect(row(cookies!)).toEqual([
      'ta-web:checklist-settings',
      'Solo si cambias los ajustes de una checklist, su filtro de pasos o «Ocultar las que tengo» en la del Dofus Ocre. Recuerda cómo quieres usar las checklists (qué paso se abre, qué se enseña en la lista y en cada paso, y el tamaño de la letra). No te identifica',
      'Hasta que lo borres o cierres sesión',
    ])
    for (const [index, rows] of [privacy!, cookies!].entries()) {
      const other = (all: string[][]) => all.filter(([key]) => key !== 'ta-web:checklist-settings')
      expect(other(rows)).toEqual(other(before[index]!))
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: CHECKLIST_SETTINGS_ROW_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('la lista de ofrendas del Almanax', () => {
  it('añade su fila en las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
      ['2026-12-26', CHECKLIST_SETTINGS_TEXTS],
      ['2026-12-27', CHECKLIST_SETTINGS_ROW_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upAlmanax(args)

    for (const [index, id] of ids.entries()) {
      const rows = await rowsOf(id)
      const at = rows.findIndex(([key]) => key === 'ta-web:almanax')
      expect(rows[at - 1]![0]).toBe('ta-web:checklist-settings')
      expect(rows[at]!.join()).toContain('tu lista de ofrendas del Almanax')
      expect(rows.filter((_, i) => i !== at)).toEqual(before[index])
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: ALMANAX_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('la fila del Almanax, sin Premium', () => {
  it('cambia solo esa fila en las dos páginas, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
      ['2026-12-26', CHECKLIST_SETTINGS_TEXTS],
      ['2026-12-27', CHECKLIST_SETTINGS_ROW_TEXTS],
      ['2026-12-28', ALMANAX_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upAlmanaxRow(args)

    for (const [index, id] of ids.entries()) {
      const rows = await rowsOf(id)
      const at = rows.findIndex(([key]) => key === 'ta-web:almanax')
      expect(rows[at]!.join()).toContain('olo si cambias tu lista de ofrendas del Almanax')
      expect(rows[at]!.join()).not.toContain('Premium')
      expect(rows[at]!.at(-1)).toBe('Hasta que lo borres o cierres sesión')
      expect(rows.filter((_, i) => i !== at)).toEqual(before[index]!.filter((_, i) => i !== at))
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: ALMANAX_ROW_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('hasta cuándo se sincronizaron las checklists', () => {
  it('añade su fila en las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
      ['2026-12-26', CHECKLIST_SETTINGS_TEXTS],
      ['2026-12-27', CHECKLIST_SETTINGS_ROW_TEXTS],
      ['2026-12-28', ALMANAX_TEXTS],
      ['2026-12-29', ALMANAX_ROW_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upSharedUntil(args)

    for (const [index, id] of ids.entries()) {
      const rows = await rowsOf(id)
      const at = rows.findIndex(([key]) => key === 'ta-web:compartidas-hasta')
      expect(rows[at - 1]![0]).toBe('ta-web:almanax')
      expect(rows[at]!.join()).toContain('hasta cuándo se sincronizaron tus checklists')
      expect(rows.filter((_, i) => i !== at)).toEqual(before[index])
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: SHARED_UNTIL_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('el camino de la guía de un Dofus', () => {
  it('añade su fila en las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
      ['2026-12-26', CHECKLIST_SETTINGS_TEXTS],
      ['2026-12-27', CHECKLIST_SETTINGS_ROW_TEXTS],
      ['2026-12-28', ALMANAX_TEXTS],
      ['2026-12-29', ALMANAX_ROW_TEXTS],
      ['2026-12-29', SHARED_UNTIL_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upDofusWay(args)

    for (const [index, id] of ids.entries()) {
      const rows = await rowsOf(id)
      const at = rows.findIndex(([key]) => key!.startsWith('ta-web:camino-dofus'))
      expect(rows[at - 1]![0]).toBe('ta-web:compartidas-hasta')
      expect(rows[at]!.join()).toContain('para seguirlo cuando abres sus misiones')
      expect(rows.filter((_, i) => i !== at)).toEqual(before[index])
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: DOFUS_WAY_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('hasta qué día se vieron las novedades', () => {
  it('añade su fila en las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
      ['2026-12-26', CHECKLIST_SETTINGS_TEXTS],
      ['2026-12-27', CHECKLIST_SETTINGS_ROW_TEXTS],
      ['2026-12-28', ALMANAX_TEXTS],
      ['2026-12-29', ALMANAX_ROW_TEXTS],
      ['2026-12-29', SHARED_UNTIL_TEXTS],
      ['2026-12-30', DOFUS_WAY_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
    const ids = [pages.privacy.id, pages.cookies.id]
    const rowsOf = async (id: number) =>
      content((await read(id)).body)
        .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
        .map(({ cells }) => cells!.map(({ text }) => text!))
    const before = await Promise.all(ids.map(rowsOf))

    const args = { db: payload.db.drizzle, payload, req: {} } as unknown as Parameters<typeof up>[0]
    await upNewsSeen(args)

    for (const [index, id] of ids.entries()) {
      const rows = await rowsOf(id)
      const at = rows.findIndex(([key]) => key === 'ta-web:novedades-vistas')
      expect(rows[at - 1]![0]).toContain('ta-web:camino-dofus')
      expect(rows[at]!.join()).toContain('para señalar lo nuevo. No te identifica')
      expect(rows.filter((_, i) => i !== at)).toEqual(before[index])
    }

    const first = await everything(...ids)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: NEWS_SEEN_TEXTS })
    expect(await everything(...ids)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})

describe('las donaciones que dan Premium', () => {
  /** Los apartados 7 y 8 de los términos publicados (docs/legal/terminos-borrador.md). */
  const terms = async () => {
    const draft = path.join(import.meta.dirname, '../../docs/legal/terminos-borrador.md')
    const text = (await readFile(draft, 'utf8')).replaceAll('\r', '')
    const service = text.split('## 7. Disponibilidad del servicio')[1]!.trim().split('\n')[0]!
    return payload.create({
      collection: 'pages',
      data: {
        title: 'Términos de uso',
        slug: TERMS,
        state: 'published',
        body: bodyOf(
          `<p><strong>Última actualización: 12 de diciembre de 2026</strong></p><h2>7. Disponibilidad del servicio</h2><p>${service}</p><h2>8. Cambios en el servicio</h2><p>Podemos añadir, cambiar o quitar funciones.</p>`,
        ),
        _status: 'published',
      },
      overrideAccess: true,
    })
  }
  const publishAllBefore = async () => {
    for (const [day, texts] of [
      ['2026-12-23', LEGAL_TEXTS],
      ['2026-12-23', BOARD_TEXTS],
      ['2026-12-24', BOARD_REPORTS_TEXTS],
      ['2026-12-24', TRADES_TEXTS],
      ['2026-12-24', GAMES_TEXTS],
      ['2026-12-26', OVERLAY_SETTINGS_TEXTS],
      ['2026-12-26', CHECKLIST_SETTINGS_TEXTS],
      ['2026-12-27', CHECKLIST_SETTINGS_ROW_TEXTS],
      ['2026-12-28', ALMANAX_TEXTS],
      ['2026-12-29', ALMANAX_ROW_TEXTS],
      ['2026-12-29', SHARED_UNTIL_TEXTS],
      ['2026-12-30', DOFUS_WAY_TEXTS],
    ] as const) {
      const now = new Date(`${day}T15:00:00.000Z`)
      await publishLegalTexts({ db: payload.db.drizzle, logger, now, texts })
    }
  }
  const args = () =>
    ({ db: payload.db.drizzle, payload, req: {} }) as unknown as Parameters<typeof up>[0]
  const rowsOf = async (id: number) =>
    content((await read(id)).body)
      .flatMap((block) => (block.blockType === 'table' ? block.rows! : []))
      .map(({ cells }) => cells!.map(({ text }) => text!))

  it('añaden sus filas y sus apartados en las dos páginas y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    const { id: termsId } = await terms()
    await publishAllBefore()
    const ids = [pages.privacy.id, pages.cookies.id]
    const before = await Promise.all(ids.map(rowsOf))

    await upSupport(args())

    const added = [
      [
        /^Donaciones en Ko-fi que te dieron Premium: /,
        /^Tu código para las donaciones/,
        /^Darte Premium por una donación/,
        /^Guardar un tiempo las donaciones/,
        /^Ko-fi$/,
        /^Donaciones que te dieron Premium/,
        /^Donaciones que no sabemos/,
      ],
      // La de cookies no cambia.
      [],
    ]
    for (const [index, id] of ids.entries()) {
      const old = new Set(before[index]!.map((row) => JSON.stringify(row)))
      const rows = await rowsOf(id)
      const fresh = rows.filter((row) => !old.has(JSON.stringify(row)))
      expect(fresh).toHaveLength(added[index]!.length)
      for (const [at, name] of added[index]!.entries()) expect(fresh[at]![0]).toMatch(name)
      expect(rows.filter((row) => !fresh.includes(row))).toEqual(before[index])
    }
    const privacy = JSON.stringify((await read(ids[0]!)).body)
    const at = [
      'Si juegas al reto del día',
      'Si donas a Torre en Ko-fi',
      'Panel de administración',
    ].map((heading) => privacy.indexOf(heading))
    expect(at).toEqual([...at].sort((a, b) => a - b))
    const said = JSON.stringify((await read(termsId)).body)
    const order = [
      '7. Disponibilidad del servicio',
      'Premium por donar en Ko-fi',
      'Qué da Premium.',
      '8. Cambios en el servicio',
    ].map((text) => said.indexOf(text))
    expect(order).not.toContain(-1)
    expect(order).toEqual([...order].sort((a, b) => a - b))

    const first = await everything(...ids, termsId)
    for (const texts of [SUPPORT_TEXTS, SUPPORT_TERMS])
      await publishLegalTexts({ db: payload.db.drizzle, logger, texts })
    expect(await everything(...ids, termsId)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('si Torre cambió los términos, los deja y publica igual la privacidad', async () => {
    const pages = await createBoth()
    const { id } = await terms()
    await publishAllBefore()
    const body = JSON.parse(
      JSON.stringify((await read(id)).body).replace('Hacemos lo posible', 'Intentamos'),
    ) as Body
    await payload.update({ collection: 'pages', id, data: { body }, overrideAccess: true })
    const left = await everything(id)

    await upSupport(args())

    expect(await everything(id)).toBe(left)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: SUPPORT_TERMS })
    expect(warned()).toContain('terminos')
    expect(JSON.stringify((await read(pages.privacy.id)).body)).toContain('Si donas a Torre')
  })

  it('el mínimo pasa a 4 euros en los términos y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    const { id } = await terms()
    await publishAllBefore()
    await upSupport(args())
    const ids = [pages.privacy.id, pages.cookies.id]
    const [others, before] = [
      await everything(...ids),
      JSON.stringify(content((await read(id)).body)),
    ]
    const old = 'Una donación en Ko-fi de 3,99 dólares o euros, o más, da 30 días de Premium.'
    expect(before).toContain(old)

    await upSupportMinimum(args())

    expect(JSON.stringify(content((await read(id)).body))).toBe(
      before.replace(old, 'Una donación en Ko-fi de 4 euros o más da 30 días de Premium.'),
    )
    expect(await everything(...ids)).toBe(others)
    const first = await everything(id)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: SUPPORT_MINIMUM_TERMS })
    expect(await everything(id)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('los importes y sus días pasan a los términos y nada más, y solo una vez', async () => {
    const pages = await createBoth()
    const { id } = await terms()
    await publishAllBefore()
    await upSupport(args())
    await upSupportMinimum(args())
    const ids = [pages.privacy.id, pages.cookies.id]
    const others = await everything(...ids)
    const before = JSON.stringify(content((await read(id)).body))

    await upSupportTiers(args())

    const [{ paragraphs }] = SUPPORT_TIERS_TERMS.pages as [(typeof SUPPORT_TIERS_TERMS.pages)[0]]
    const expected = paragraphs.reduce((text, { find, replace }) => {
      expect(text).toContain(find)
      return text.replace(find!, replace!)
    }, before)
    expect(JSON.stringify(content((await read(id)).body))).toBe(expected)
    expect(await everything(...ids)).toBe(others)
    const first = await everything(id)
    await publishLegalTexts({ db: payload.db.drizzle, logger, texts: SUPPORT_TIERS_TERMS })
    expect(await everything(id)).toBe(first)
    expect(logger.warn).not.toHaveBeenCalled()
  })
})
