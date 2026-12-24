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
import { tradesEnabled } from '@/lib/trades/flag'
import type { TradeModerationTab } from '@/lib/trades/moderation'

import { CommentsQueue } from './CommentsQueue'
import {
  MODERATION_TABS,
  PRIVATE_TABS,
  boardQueueFor,
  pendingBySection,
  queueFor,
  tradeQueueFor,
} from './moderation'
import { COMMENTS_PATH } from './path'

const t = panelStrings.comments
const tb = panelStrings.boardQueue
const tt = panelStrings.tradeQueue

/** `?ver=`: la cola del tablero de anuncios o la de los intercambios; sin él, la de los comentarios. */
const SECTION_PARAM = { board: 'tablero', trades: 'intercambios' } as const
type Section = 'comments' | keyof typeof SECTION_PARAM
const TEXTS = { comments: t, board: tb, trades: tt }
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

/** Las personas y los mensajes de los intercambios de almas de una pestaña (C2). */
async function tradeItems(req: Req, tab: TradeModerationTab, page: Page): Promise<QueueItem[]> {
  const rows = await tradeQueueFor(req.payload.db.drizzle, req.user, tab, page)
  return rows.map((row) => ({
    id: row.id,
    memberId: row.memberId,
    authorName: row.author.name,
    authorHead: row.author.head,
    place: { before: tt[row.kind], name: `${row.other} (${row.server})`, path: null },
    body: row.body,
    when: relativeTime(row.createdAt),
    status: row.hidden ? 'hidden' : 'published',
    hiddenBy: row.hidden ? 'moderator' : null,
    reports: row.reason ? 1 : 0,
    reasons: row.reason ? { [row.reason]: 1 } : {},
    authorBlocked: row.authorBlocked,
    trade: { kind: row.kind, gone: row.gone, around: row.around },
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
 * Con el tablero de anuncios (C1) o el intercambio de almas (C2) encendidos trae además su cola
 * (`?ver=tablero`, `?ver=intercambios`): lo reportado y lo oculto, sin «Todos», porque lo demás son
 * conversaciones privadas. Apagados, no se nombran.
 */
export async function CommentsView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const adminRoute = req.payload.config.routes.admin
  if (!req.user) redirect(`${adminRoute}/login?redirect=${adminRoute}${COMMENTS_PATH}`)

  const allowed = canModerateComments(req.user as { role?: string | null })
  const boardOn = allowed && boardEnabled(process.env)
  const tradesOn = allowed && tradesEnabled(process.env)
  const sections: Section[] = ['comments']
  if (boardOn) sections.push('board')
  if (tradesOn) sections.push('trades')
  const wantedSection = first(searchParams?.ver)
  const section =
    sections.find((name) => name !== 'comments' && SECTION_PARAM[name] === wantedSection) ??
    'comments'
  const tabs = section === 'comments' ? MODERATION_TABS : PRIVATE_TABS
  const tabParam = first(searchParams?.tab)
  const tab = tabs.find((name) => name === tabParam) ?? 'reported'
  const page = Math.min(MAX_PAGE, Math.max(1, Math.floor(Number(first(searchParams?.page))) || 1))

  let items: QueueItem[] = []
  let hasMore = false
  if (allowed) {
    // Una más de las que se enseñan: dice si hay una página siguiente.
    const wanted = { limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE }
    const privateTab = tab === 'hidden' ? 'hidden' : 'reported'
    const rows = await {
      comments: () => commentItems(req, tab, wanted),
      board: () => boardItems(req, privateTab, wanted),
      trades: () => tradeItems(req, privateTab, wanted),
    }[section]()
    hasMore = rows.length > PAGE_SIZE
    items = rows.slice(0, PAGE_SIZE)
  }
  // Sin los números la cola sirve igual, como el menú (PanelNav).
  const pending =
    sections.length > 1
      ? await pendingBySection(req.payload.db.drizzle, req.user).catch((error: unknown) => {
          captureException(error)
          return null
        })
      : null

  const base = `${adminRoute}${COMMENTS_PATH}`
  const see = (name: Section) => (name === 'comments' ? '' : `ver=${SECTION_PARAM[name]}`)
  const href = (nextTab: string, nextPage = 1) =>
    `${base}?${see(section) && `${see(section)}&`}tab=${nextTab}${nextPage > 1 ? `&page=${nextPage}` : ''}`
  const texts = TEXTS[section]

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
            {sections.length > 1 && (
              <nav className="ta-comments__sections" aria-label={tb.sectionsLabel}>
                {sections.map((name) => {
                  const count = pending?.[name]
                  return (
                    <Link
                      key={name}
                      href={see(name) ? `${base}?${see(name)}` : base}
                      prefetch={false}
                      aria-current={name === section ? 'page' : undefined}
                    >
                      {tb.sections[name]}
                      {count ? (
                        <span className="ta-nav__badge">
                          <span aria-hidden="true">{count}</span>
                          <span className="ta-sr-only">{navStrings.commentsPending(count)}</span>
                        </span>
                      ) : null}
                    </Link>
                  )
                })}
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
              key={`${section}-${tab}-${page}`}
              tab={tab}
              initialItems={items}
              adminRoute={adminRoute}
              boardOn={boardOn}
              tradesOn={tradesOn}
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
