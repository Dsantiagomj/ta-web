// Las filas de «Resumen» (DESIGN.md, `/cuenta`), de lo que leyó src/lib/members/summary.ts: qué dice
// cada una y adónde lleva. Sin React ni base (tests/unit/resumen-rows.test.ts).
import { boardHref } from '@/components/board/board-url'
import { leftText, spotsText } from '@/components/board/logic'
import { relativeTime } from '@/components/game/comments/logic'
import { isDue, leftOf } from '@/components/trades/logic'
import { tradeNoticeStrings } from '@/components/trades/notice-strings'
import { tradeStrings } from '@/components/trades/strings'
import { tradesHref } from '@/components/trades/trades-url'
import { SUMMARY_ROWS, type MemberSummary, type SummaryGroup } from '@/lib/members/summary'
import { targetKey } from '@/lib/board/places'
import { dots } from '@/lib/text/dots'

import { resumenStrings as s } from './resumen-strings'

/** De qué es la imagen de una fila: la busca Resumen.tsx, que tiene lo publicado delante. */
export type RowArt =
  { target: string } | { soul: number | null } | { checklist: string } | { guide: true }

export type SummaryRow = {
  id: string
  art: RowArt
  title: string
  detail: string
  href: string
}
export type PendingRow = SummaryRow & { action: string }
export type MoreLink = { label: string; href: string }

type Board = NonNullable<MemberSummary['board']>
type Trades = NonNullable<MemberSummary['trades']>
type Post = Board['posts'][number]
type Trade = Trades['trades'][number]

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
const soulOf = (trade: Trade) => (trade.gets[0] ?? trade.gives[0])?.monsterId ?? null
const tradeHref = (trade: string) => tradesHref({ tab: 'mine', trade })
const kinds: Record<string, readonly [(name: string) => string, string] | undefined> =
  tradeNoticeStrings.kinds

/** Una por conversación: lo último que le escribieron, o que lo sumaron al grupo si fue después. */
function boardPending({ posts, replies, added }: Board, now: number): PendingRow[] {
  const byId = new Map(posts.map((post) => [post.id, post]))
  const rowOf = (one: { post: string; at: string }, title: string) => {
    const post = byId.get(one.post)
    return {
      at: one.at,
      id: one.post,
      art: { target: post ? targetKey(post.target.kind, post.target.ref) : '' },
      title,
      detail: dots([s.pending.board, relativeTime(one.at, now)]),
      href: boardHref({ mine: true, post: one.post }),
      action: s.pending.answer,
    }
  }
  const rows = [
    ...replies.map((reply) => {
      const asked = byId
        .get(reply.post)
        ?.waiting.some((person) => person.asked && person.id === reply.profile)
      return rowOf(reply, s.pending[asked ? 'asked' : 'replied'](reply.name, reply.target))
    }),
    ...added.map((one) => ({
      ...rowOf(one, s.pending.added(one.name, one.target)),
      action: s.pending.open,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at))
  return rows
    .filter((row, i) => rows.findIndex((one) => one.id === row.id) === i)
    .map(({ at: _at, ...row }) => row)
}

/** Lo que espera su respuesta o su confirmación, y lo demás que aún no vio. */
function tradesPending({ trades, news }: Trades, now: number): PendingRow[] {
  const seen = new Map(news.map((one) => [one.trade, one]))
  const waiting = trades.flatMap((trade): PendingRow[] => {
    const row = { id: trade.id, art: { soul: soulOf(trade) }, href: tradeHref(trade.id) }
    const { name } = trade.person
    if (isDue(trade)) {
      const { text, one } = leftOf(trade.expiresAt, now)
      return [
        {
          ...row,
          title: trade.round > 1 ? s.pending.countered(name) : kinds.offer![0](name),
          detail: dots([s.pending.trades, s.pending.toAnswer(text, one)]),
          action: s.pending.offer,
        },
      ]
    }
    const { me, them } = trade.confirmed
    if (trade.state !== 'accepted' || me || !them) return []
    const [title, detail] = kinds.confirm!
    return [{ ...row, title: title(name), detail, action: s.pending.open }]
  })
  const listed = new Set(waiting.map((row) => row.id))
  const byId = new Map(trades.map((trade) => [trade.id, trade]))
  const others = [...seen.values()].flatMap((one): PendingRow[] => {
    const said = kinds[one.kind]
    if (!said || listed.has(one.trade)) return []
    const trade = byId.get(one.trade)
    return [
      {
        id: one.trade,
        art: { soul: trade ? soulOf(trade) : null },
        title: said[0](one.name),
        detail: dots([s.pending.trades, relativeTime(one.at, now)]),
        href: tradeHref(one.trade),
        action: s.pending.open,
      },
    ]
  })
  return [...waiting, ...others]
}

const guidesPending = (guides: MemberSummary['guides'], now: number): PendingRow[] =>
  guides
    .filter((guide) => guide.updated)
    .map((guide) => ({
      id: String(guide.id),
      art: { guide: true },
      title: s.pending.guide(guide.title),
      detail: guide.changeNote
        ? s.pending.what(guide.changeNote)
        : dots([s.guides.title, relativeTime(guide.updatedAt!, now)]),
      href: `/${guide.slug}`,
      action: s.pending.read,
    }))

/** «Pendiente de ti»: unas pocas de cada parte, y adónde ir por las demás. */
export function pendingRows(
  { board, trades, guides }: MemberSummary,
  now: number,
): { rows: PendingRow[]; more: MoreLink[] } {
  const { more } = s.pending
  const parts = [
    {
      rows: board ? boardPending(board, now) : [],
      more: { label: more.board, href: boardHref({ mine: true }) },
    },
    {
      rows: trades ? tradesPending(trades, now) : [],
      more: { label: more.trades, href: tradesHref({ tab: 'mine' }) },
    },
    { rows: guidesPending(guides, now), more: { label: more.guides, href: '/guardadas' } },
  ]
  return {
    rows: parts.flatMap((part) => part.rows.slice(0, SUMMARY_ROWS)),
    more: parts.filter((part) => part.rows.length > SUMMARY_ROWS).map((part) => part.more),
  }
}

/** Los anuncios en los que está: los que siguen, delante de los caducados. */
export function boardRows(posts: Post[], mine: ReadonlySet<string>, now: number): SummaryRow[] {
  const expired = (post: Post) => Number(post.state === 'expired')
  return [...posts]
    .sort((a, b) => expired(a) - expired(b))
    .slice(0, SUMMARY_ROWS)
    .map((post) => {
      const left = leftText(post, now)
      const { name } = post.author
      const inside = post.joined.some((person) => mine.has(person.id))
      return {
        id: post.id,
        art: { target: targetKey(post.target.kind, post.target.ref) },
        title: post.target.name,
        detail: post.mine
          ? dots([s.board.mine, lower(spotsText(post)), left && lower(left)])
          : dots([
              inside ? s.board.inside(name) : s.board.replied(name),
              post.state === 'expired' && lower(spotsText(post)),
            ]),
        href: boardHref({ mine: true, post: post.id }),
      }
    })
}

function tradeState(trade: Trade): string {
  const { groups, states, confirmedMe, confirmedThem } = tradeStrings.mine
  if (trade.state === 'open') return isDue(trade) ? groups.due : groups.waiting
  if (trade.state !== 'accepted') return states[trade.state]
  if (trade.confirmed.me) return confirmedMe(trade.person.name)
  return trade.confirmed.them ? confirmedThem(trade.person.name) : s.trades.accepted
}

export const tradeRows = (trades: Trade[]): SummaryRow[] =>
  trades.slice(0, SUMMARY_ROWS).map((trade) => ({
    id: trade.id,
    art: { soul: soulOf(trade) },
    title: s.trades.with(trade.person.name),
    detail: tradeState(trade),
    href: tradeHref(trade.id),
  }))

export const groupRows = (groups: SummaryGroup[]): SummaryRow[] =>
  groups.map(({ id, checklist, others, step }) => ({
    id,
    art: { checklist: checklist.slug },
    title: s.groups.of(checklist.name),
    detail: dots([
      others.length > 0 ? s.groups.with(others) : s.groups.alone,
      step !== null && s.groups.step(step),
    ]),
    href: `/${checklist.slug}`,
  }))

/** Las que cambiaron, delante; después, la última guardada. */
export const guideRows = (guides: MemberSummary['guides']): SummaryRow[] =>
  [...guides]
    .sort((a, b) => Number(b.updated) - Number(a.updated))
    .slice(0, SUMMARY_ROWS)
    .map((guide) => ({
      id: String(guide.id),
      art: { guide: true },
      title: guide.title,
      detail: guide.updated ? s.guides.updated : s.guides.current,
      href: `/${guide.slug}`,
    }))
