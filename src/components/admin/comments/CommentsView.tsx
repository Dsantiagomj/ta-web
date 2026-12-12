import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { canModerateComments } from '@/collections/editorial-access'
import { type QueueItem } from '@/lib/admin/comments-queue'
import { relativeTime } from '@/lib/admin/strings'
import { panelStrings } from '@/lib/admin/strings'

import { CommentsQueue } from './CommentsQueue'
import { isModerationTab, queueFor } from './moderation'
import { COMMENTS_PATH } from './path'

const t = panelStrings.comments

/** Comentarios por página de la cola. */
const PAGE_SIZE = 50
/** Tope de la página que llega en la dirección: un número enorme no llega a la base. */
const MAX_PAGE = 10_000

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * «Comentarios» (CMT-4), en /admin/comentarios: la cola de moderación de las guías. Una vista
 * propia de Payload no pide sesión ni lleva la plantilla del panel por su cuenta: aquí se ponen
 * las dos cosas. Solo quien puede moderar (un administrador o una cuenta con «Moderar
 * comentarios») ve la cola; a los demás ni se les consulta la base. Las pestañas son enlaces; las
 * acciones, de servidor (actions.ts) y las anima la lista (CommentsQueue). No sale en las
 * páginas públicas.
 */
export async function CommentsView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const adminRoute = req.payload.config.routes.admin
  if (!req.user) redirect(`${adminRoute}/login?redirect=${adminRoute}${COMMENTS_PATH}`)

  const allowed = canModerateComments(req.user as { role?: string | null })
  const tabParam = first(searchParams?.tab)
  const tab = isModerationTab(tabParam) ? tabParam : 'reported'
  const page = Math.min(MAX_PAGE, Math.max(1, Math.floor(Number(first(searchParams?.page))) || 1))

  let items: QueueItem[] = []
  let hasMore = false
  if (allowed) {
    // Una más de las que se enseñan: dice si hay una página siguiente.
    const rows = await queueFor(req.payload.db.drizzle, req.user, tab, {
      limit: PAGE_SIZE + 1,
      offset: (page - 1) * PAGE_SIZE,
    })
    hasMore = rows.length > PAGE_SIZE
    const shown = rows.slice(0, PAGE_SIZE)
    const guideIds = [...new Set(shown.map((row) => row.guideId))]
    const titles = new Map<number, string>()
    if (guideIds.length > 0) {
      const { docs } = await req.payload.find({
        collection: 'quest-guides',
        where: { id: { in: guideIds } },
        select: { title: true },
        depth: 0,
        limit: guideIds.length,
        pagination: false,
        overrideAccess: true,
      })
      for (const doc of docs) if (doc.title) titles.set(Number(doc.id), doc.title)
    }
    items = shown.map((row) => ({
      id: row.id,
      memberId: row.memberId,
      authorName: row.author.name,
      authorHead: row.author.head,
      guideId: row.guideId,
      guideTitle: titles.get(row.guideId) ?? null,
      body: row.body,
      when: relativeTime(row.createdAt),
      status: row.status,
      hiddenBy: row.hiddenBy,
      reports: row.reports,
      reasons: row.reasons,
      authorBlocked: row.authorBlocked,
    }))
  }

  const href = (nextTab: string, nextPage = 1) =>
    `${adminRoute}${COMMENTS_PATH}?tab=${nextTab}${nextPage > 1 ? `&page=${nextPage}` : ''}`

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user}
      viewType="comments"
      // Una copia: el objeto de initPageResult está congelado y React 19 lo intenta escribir.
      visibleEntities={{
        collections: [...visibleEntities.collections],
        globals: [...visibleEntities.globals],
      }}
    >
      <Gutter className="ta-guide ta-comments">
        <h1>{t.title}</h1>
        {!allowed ? (
          <p role="status">{t.noAccess}</p>
        ) : (
          <>
            <p className="ta-guide__intro">{t.intro}</p>
            <nav className="ta-comments__tabs" aria-label={t.tabsLabel}>
              {(['reported', 'hidden', 'all'] as const).map((name) => (
                <Link
                  key={name}
                  href={href(name)}
                  prefetch={false}
                  aria-current={name === tab ? 'page' : undefined}
                >
                  {t.tabs[name]}
                </Link>
              ))}
            </nav>
            {/* Cambiar de pestaña o de página monta una lista nueva con lo que trajo el servidor. */}
            <CommentsQueue
              key={`${tab}-${page}`}
              tab={tab}
              initialItems={items}
              adminRoute={adminRoute}
            />
            {(page > 1 || hasMore) && (
              <p className="ta-comments__pages">
                {page > 1 && (
                  <Link href={href(tab, page - 1)} prefetch={false}>
                    {t.newer}
                  </Link>
                )}
                {hasMore && (
                  <Link href={href(tab, page + 1)} prefetch={false}>
                    {t.older}
                  </Link>
                )}
              </p>
            )}
          </>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}
