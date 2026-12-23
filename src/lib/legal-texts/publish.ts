// Publica los textos legales aprobados (./content.ts) en las dos páginas, o en ninguna.
import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import { LEGAL_PAGES } from './content'
import { type Body, colombiaDate, planPage } from './plan'
import { type Db, insertVersion, readBody, updateBody } from './store'

interface PublishArgs {
  db: Pick<MigrateUpArgs['db'], 'execute' | 'transaction'>
  logger: {
    info(message: string): void
    warn(message: string): void
    error(message: unknown): void
  }
  now?: Date
}

const UNTOUCHED =
  'Textos legales: no se ha cambiado ninguna de las dos páginas. Publícalos a mano en el panel.'

/**
 * Nunca lanza: unos textos que no salen se publican a mano, pero no paran un release. Corre dentro
 * de la transacción de la migración, en un punto de guardado: si algo falla, se deshace solo esto.
 */
export async function publishLegalTexts({ db, logger, now = new Date() }: PublishArgs) {
  try {
    await db.transaction((tx) => publish(tx, logger, now))
  } catch (error) {
    logger.error(error)
    logger.warn(UNTOUCHED)
  }
}

async function publish(db: Db, logger: PublishArgs['logger'], now: Date): Promise<void> {
  // Bloquea las dos filas: el panel sigue abierto mientras corre el release.
  const { rows: pages } = (await db.execute(sql`SELECT "id", "slug", "_status" AS "status",
      to_char("updated_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "updatedAt"
    FROM "pages" WHERE "slug" IN (${sql.join(
      LEGAL_PAGES.map(({ slug }) => sql`${slug}`),
      sql`, `,
    )}) ORDER BY "slug" FOR UPDATE`)) as unknown as {
    rows: { id: number; slug: string; status: string; updatedAt: string }[]
  }
  if (pages.length === 0) {
    logger.info('Textos legales: esta base no tiene las páginas; no hay nada que cambiar.')
    return
  }

  const today = colombiaDate(now)
  const problems: string[] = []
  const pending: { id: number; slug: string; updatedAt: string; before: Body; after: Body }[] = []
  let done = 0
  for (const legal of LEGAL_PAGES) {
    const page = pages.find(({ slug }) => slug === legal.slug)
    if (page?.status !== 'published') {
      problems.push(`${legal.slug}: ${page ? 'no está publicada' : 'no existe'}`)
      continue
    }
    const before = await readBody(db, 'pages', page.id)
    const plan = before && planPage(before, legal, today)
    if (!plan) problems.push(`${legal.slug}: tiene un bloque que no es de texto ni una tabla`)
    else if (plan.status === 'changed') {
      problems.push(`${legal.slug}: ${plan.problems.join('; ')}`)
    } else if (plan.status === 'done') done += 1
    else pending.push({ ...page, before: before!, after: plan.body })
  }

  if (problems.length === 0 && done === LEGAL_PAGES.length) {
    logger.info('Textos legales: las dos páginas ya los tienen.')
    return
  }
  if (problems.length === 0 && done > 0)
    problems.push('solo una de las dos tiene los textos nuevos')
  if (problems.length > 0) {
    for (const problem of problems) logger.warn(`Textos legales: ${problem}`)
    logger.warn(UNTOUCHED)
    return
  }

  for (const page of pending) await publishPage(db, page, { logger, now, today })
  logger.info(`Textos legales: publicadas las dos páginas, con fecha del ${today}.`)
}

async function publishPage(
  db: Db,
  {
    id,
    slug,
    updatedAt,
    before,
    after,
  }: {
    id: number
    slug: string
    updatedAt: string
    before: Body
    after: Body
  },
  { logger, now, today }: { logger: PublishArgs['logger']; now: Date; today: string },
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
  const legal = LEGAL_PAGES.find((entry) => entry.slug === slug)!
  const plan = draftBody && planPage(draftBody, legal, today)
  if (plan?.status === 'pending') await updateBody(db, '_pages_v', plan.body)
  else if (plan?.status !== 'done') {
    logger.warn(
      `Textos legales: ${slug} tiene un borrador sin publicar que se queda como estaba, con textos ` +
        'viejos. Antes de publicarlo, pon en él los nuevos.',
    )
  }
  const after1ms = new Date(now.getTime() + 1).toISOString()
  await db.execute(sql`UPDATE "_pages_v" SET "updated_at" = ${after1ms}, "version_updated_at" = ${after1ms}
    WHERE "id" = ${draft.id}`)
}
