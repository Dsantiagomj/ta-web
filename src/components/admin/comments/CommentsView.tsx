import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { captureException } from '@sentry/nextjs'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { canModerateComments } from '@/collections/editorial-access'
import { type QueueItem } from '@/lib/admin/comments-queue'
import { navStrings } from '@/lib/admin/nav-strings'
import { panelStrings, relativeTime } from '@/lib/admin/strings'
import { boardEnabled } from '@/lib/board/flag'
import type { BoardModerationTab } from '@/lib/board/moderation'
import type { ModerationTab } from '@/lib/comments/store'

import { CommentsQueue } from './CommentsQueue'
import {
  BOARD_TABS,
  MODERATION_TABS,
  boardQueueFor,
  pendingBySection,
  queueFor,
} from './moderation'
import { COMMENTS_PATH } from './path'

const t = panelStrings.comments
const tb = panelStrings.boardQueue

/** `?ver=tablero`: la cola del tablero de anuncios. */
const BOARD_SECTION = 'tablero'
/** Comentarios por página de la cola. */
const PAGE_SIZE = 50
/** Tope de la página que llega en la dirección: un número enorme no llega a la base. */
const MAX_PAGE = 10_000

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

type Page = { limit: number; offset: number }
type Req = AdminViewServerProps['initPageResult']['req']

/** Los comentarios de las guías de una pestaña, con el título de su guía. */
async function commentItems(req: Req, tab: ModerationTab, page: Page): Promise<QueueItem[]> {
  const rows = await queueFor(req.payload.db.drizzle, req.user, tab, page)
  const guideIds = [...new Set(rows.map((row) => row.guideId))]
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
  return rows.map((row) => {
    const title = titles.get(row.guideId)
    return {
      id: row.id,
      memberId: row.memberId,
      authorName: row.author.name,
      authorHead: row.author.head,
      place: {
        before: t.in,
        // Una guía borrada no tiene título ni a dónde ir.
        name: title ?? `#${row.guideId}`,
        path: title ? `/collections/quest-guides/${row.guideId}` : null,
      },
      body: row.body,
      when: relativeTime(row.createdAt),
      status: row.status,
      hiddenBy: row.hiddenBy,
      reports: row.reports,
      reasons: row.reasons,
      authorBlocked: row.authorBlocked,
    }
  })
}

/** Los anuncios y los mensajes del tablero de una pestaña (C1). */
async function boardItems(req: Req, tab: BoardModerationTab, page: Page): Promise<QueueItem[]> {
  const rows = await boardQueueFor(req.payload.db.drizzle, req.user, tab, page)
  return rows.map((row) => ({
    id: row.id,
    memberId: row.memberId,
    authorName: row.author.name,
    authorHead: row.author.head,
    place: { before: tb[row.kind], name: `${row.target.name} (${row.target.server})`, path: null },
    body: row.body,
    when: relativeTime(row.createdAt),
    status: row.hiddenBy ? 'hidden' : 'published',
    hiddenBy: row.hiddenBy,
    reports: row.reports,
    reasons: row.reasons,
    authorBlocked: row.authorBlocked,
    board: { kind: row.kind, postId: row.postId, gone: row.gone, around: row.around },
  }))
}

/**
 * «Comentarios» (CMT-4), en /admin/comentarios: la cola de moderación de las guías. Una vista
 * propia de Payload no pide sesión ni lleva la plantilla del panel por su cuenta: aquí se ponen
 * las dos cosas. Solo quien puede moderar (un administrador o una cuenta con «Moderar
 * comentarios») ve la cola; a los demás ni se les consulta la base. Las pestañas son enlaces; las
 * acciones, de servidor (actions.ts) y las anima la lista (CommentsQueue). No sale en las
 * páginas públicas.
 *
 * Con el tablero de anuncios encendido (C1) trae además su cola (`?ver=tablero`): lo reportado y lo
 * oculto, sin «Todos», porque lo demás son conversaciones privadas. Apagado, no se nombra.
 */
export async function CommentsView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const adminRoute = req.payload.config.routes.admin
  if (!req.user) redirect(`${adminRoute}/login?redirect=${adminRoute}${COMMENTS_PATH}`)

  const allowed = canModerateComments(req.user as { role?: string | null })
  const boardOn = allowed && boardEnabled(process.env)
  const board = boardOn && first(searchParams?.ver) === BOARD_SECTION
  const tabs = board ? BOARD_TABS : MODERATION_TABS
  const tabParam = first(searchParams?.tab)
  const tab = tabs.find((name) => name === tabParam) ?? 'reported'
  const page = Math.min(MAX_PAGE, Math.max(1, Math.floor(Number(first(searchParams?.page))) || 1))

  let items: QueueItem[] = []
  let hasMore = false
  if (allowed) {
    // Una más de las que se enseñan: dice si hay una página siguiente.
    const wanted = { limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE }
    const rows = await (board
      ? boardItems(req, tab === 'hidden' ? 'hidden' : 'reported', wanted)
      : commentItems(req, tab, wanted))
    hasMore = rows.length > PAGE_SIZE
    items = rows.slice(0, PAGE_SIZE)
  }
  // Sin los números la cola sirve igual, como el menú (PanelNav).
  const pending = boardOn
    ? await pendingBySection(req.payload.db.drizzle, req.user).catch((error: unknown) => {
        captureException(error)
        return null
      })
    : null

  const base = `${adminRoute}${COMMENTS_PATH}`
  const href = (nextTab: string, nextPage = 1) =>
    `${base}?${board ? `ver=${BOARD_SECTION}&` : ''}tab=${nextTab}${nextPage > 1 ? `&page=${nextPage}` : ''}`
  const texts = board ? tb : t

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
            {boardOn && (
              <nav className="ta-comments__sections" aria-label={tb.sectionsLabel}>
                {(
                  [
                    [tb.sections.comments, base, pending?.comments, !board],
                    [tb.sections.board, `${base}?ver=${BOARD_SECTION}`, pending?.board, board],
                  ] as const
                ).map(([name, to, count, current]) => (
                  <Link
                    key={name}
                    href={to}
                    prefetch={false}
                    aria-current={current ? 'page' : undefined}
                  >
                    {name}
                    {count ? (
                      <span className="ta-nav__badge">
                        <span aria-hidden="true">{count}</span>
                        <span className="ta-sr-only">{navStrings.commentsPending(count)}</span>
                      </span>
                    ) : null}
                  </Link>
                ))}
              </nav>
            )}
            <p className="ta-guide__intro">{texts.intro}</p>
            <nav className="ta-comments__tabs" aria-label={texts.tabsLabel}>
              {tabs.map((name) => (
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
              key={`${board}-${tab}-${page}`}
              tab={tab}
              initialItems={items}
              adminRoute={adminRoute}
              boardOn={boardOn}
              label={texts.listLabel}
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
