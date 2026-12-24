// Publica unos textos legales aprobados en todas sus páginas, o en ninguna.
import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import { type Body, colombiaDate, type PageDates, planPage } from './plan'
import { type Db, insertVersion, readBody, updateBody } from './store'
import type { LegalPage, LegalTexts } from './types'

interface PublishArgs {
  db: Pick<MigrateUpArgs['db'], 'execute' | 'transaction'>
  logger: {
    info(message: string): void
    warn(message: string): void
    error(message: unknown): void
  }
  texts: LegalTexts
  now?: Date
}

/** Cómo se nombran en el registro las páginas de unos textos: una sola, o las dos. */
const LOG = {
  one: {
    done: 'la página ya los tiene.',
    published: 'publicada la página',
    untouched: 'no se ha cambiado la página.',
  },
  both: {
    done: 'las dos páginas ya los tienen.',
    published: 'publicadas las dos páginas',
    untouched: 'no se ha cambiado ninguna de las dos páginas.',
  },
} as const
const logOf = ({ pages }: LegalTexts) => (pages.length === 1 ? LOG.one : LOG.both)
const untouched = (texts: LegalTexts) =>
  `Textos legales: ${logOf(texts).untouched} Publícalos a mano en el panel.`

/**
 * Nunca lanza: unos textos que no salen se publican a mano, pero no paran un release. Corre dentro
 * de la transacción de la migración, en un punto de guardado: si algo falla, se deshace solo esto.
 */
export async function publishLegalTexts({ db, logger, texts, now = new Date() }: PublishArgs) {
  try {
    await db.transaction((tx) => publish(tx, logger, texts, now))
  } catch (error) {
    logger.error(error)
    logger.warn(untouched(texts))
  }
}

async function publish(
  db: Db,
  logger: PublishArgs['logger'],
  texts: LegalTexts,
  now: Date,
): Promise<void> {
  const { publishedDate, pages: legalPages } = texts
  // Bloquea sus filas: el panel sigue abierto mientras corre el release.
  const { rows: pages } = (await db.execute(sql`SELECT "id", "slug", "_status" AS "status",
      to_char("updated_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "updatedAt"
    FROM "pages" WHERE "slug" IN (${sql.join(
      legalPages.map(({ slug }) => sql`${slug}`),
      sql`, `,
    )}) ORDER BY "slug" FOR UPDATE`)) as unknown as {
    rows: { id: number; slug: string; status: string; updatedAt: string }[]
  }
  if (pages.length === 0) {
    logger.info('Textos legales: esta base no tiene las páginas; no hay nada que cambiar.')
    return
  }

  const today = colombiaDate(now)
  const dates = { published: publishedDate, today }
  const problems: string[] = []
  const pending: PendingPage[] = []
  let done = 0
  for (const legal of legalPages) {
    const page = pages.find(({ slug }) => slug === legal.slug)
    if (page?.status !== 'published') {
      problems.push(`${legal.slug}: ${page ? 'no está publicada' : 'no existe'}`)
      continue
    }
    const before = await readBody(db, 'pages', page.id)
    const plan = before && planPage(before, legal, dates)
    if (!plan) problems.push(`${legal.slug}: tiene un bloque que no es de texto ni una tabla`)
    else if (plan.status === 'changed') {
      problems.push(`${legal.slug}: ${plan.problems.join('; ')}`)
    } else if (plan.status === 'done') done += 1
    else pending.push({ ...page, legal, before: before!, after: plan.body })
  }

  if (problems.length === 0 && done === legalPages.length) {
    logger.info(`Textos legales: ${logOf(texts).done}`)
    return
  }
  if (problems.length === 0 && done > 0)
    problems.push('solo una de las dos tiene los textos nuevos')
  if (problems.length > 0) {
    for (const problem of problems) logger.warn(`Textos legales: ${problem}`)
    logger.warn(untouched(texts))
    return
  }

  for (const page of pending) await publishPage(db, page, { logger, now, dates })
  logger.info(`Textos legales: ${logOf(texts).published}, con fecha del ${today}.`)
}

interface PendingPage {
  id: number
  updatedAt: string
  legal: LegalPage
  before: Body
  after: Body
}

async function publishPage(
  db: Db,
  { id, updatedAt, legal, before, after }: PendingPage,
  { logger, now, dates }: { logger: PublishArgs['logger']; now: Date; dates: PageDates },
): Promise<void> {
  const at = now.toISOString()
  const { rows: history } =
    (await db.execute(sql`SELECT "id", "version__status" AS "status", "latest"
    FROM "_pages_v" WHERE "parent_id" = ${id} ORDER BY "updated_at" DESC, "id" DESC`)) as unknown as {
      rows: { id: number; status: string; latest: boolean | null }[]
    }
  const latest = history.find((version) => version.latest) ?? history[0]
  const draft = latest?.status === 'draft' ? latest : null

  // Lo publicado hasta ahora ya está en el historial: Payload lo guarda al publicar. Si no, va antes.
  if (!history.some(({ status }) => status === 'published')) {
    await insertVersion(db, id, before, { at: updatedAt, latest: false })
  }

  await updateBody(db, 'pages', after)
  await db.execute(sql`UPDATE "pages" SET "updated_at" = ${at}, "content_updated_at" = ${at}
    WHERE "id" = ${id}`)
  if (!draft) {
    await db.execute(sql`UPDATE "_pages_v" SET "latest" = false WHERE "parent_id" = ${id}`)
  }
  await insertVersion(db, id, after, { at, latest: !draft })
  if (!draft) return

  // Un borrador encima sigue siendo lo último: el panel lo cuenta como «cambios sin publicar» solo
  // si es más nuevo que lo publicado. Lleva también los textos nuevos, para que publicarlo después
  // no devuelva los viejos.
  const draftBody = await readBody(db, '_pages_v', draft.id)
  const plan = draftBody && planPage(draftBody, legal, dates)
  if (plan?.status === 'pending') await updateBody(db, '_pages_v', plan.body)
  else if (plan?.status !== 'done') {
    logger.warn(
      `Textos legales: ${legal.slug} tiene un borrador sin publicar que se queda como estaba, con ` +
        'textos viejos. Antes de publicarlo, pon en él los nuevos.',
    )
  }
  const after1ms = new Date(now.getTime() + 1).toISOString()
  await db.execute(sql`UPDATE "_pages_v" SET "updated_at" = ${after1ms}, "version_updated_at" = ${after1ms}
    WHERE "id" = ${draft.id}`)
}
