// Lo que enseña «Resumen», la primera pestaña de /cuenta (DESIGN.md, `/cuenta`): lo que espera algo
// del miembro y lo último de cada parte de su cuenta. Todo sale de las mismas lecturas que cada
// página, con sus reglas de quién ve qué. Solo lo importa esa página, que es por petición.
import { boardEnabled } from '@/lib/board/flag'
import { myPosts, unreadReplies, unseenGroups } from '@/lib/board/store'
import { listSavedGuides, type SavedGuideInfo } from '@/lib/saved-guides/http'
import { tradesEnabled } from '@/lib/trades/flag'
import { myTrades } from '@/lib/trades/mine'
import { unseenTrades } from '@/lib/trades/news'

import { groupsOfMember, readGroupView, type ChecklistInfo } from './groups'
import { readChecklistInfo } from './groups-http'
import type { Drizzle } from './viewer'

/** Cuántas filas enseña cada tarjeta; lo demás está en su página. */
export const SUMMARY_ROWS = 3
/** Los que siguen van primero, y con ellos sobra para los que esperan respuesta. */
const TRADES_READ = 20

export type SummaryGroup = {
  id: string
  checklist: { slug: string; name: string }
  /** Con quién va, sin quien mira. */
  others: string[]
  /**
   * Por qué paso va quien mira. `null` sin Premium (como en las aventuras, no le llega), si los
   * hizo todos o si la checklist no va por pasos.
   */
  step: number | null
}

export type MemberSummary = Awaited<ReturnType<typeof readMemberSummary>>

async function groupsFor(
  db: Drizzle,
  { memberId, premium }: { memberId: string; premium: boolean },
  now: Date,
  checklistOf: (id: number) => Promise<ChecklistInfo | null>,
): Promise<SummaryGroup[]> {
  const mine = await groupsOfMember(db, memberId, SUMMARY_ROWS)
  const groups = await Promise.all(
    mine.map(async ({ groupId, checklistId }): Promise<SummaryGroup[]> => {
      const checklist = await checklistOf(checklistId)
      // Sin publicar no tiene página a la que llevar.
      if (!checklist) return []
      const { slug, name, stepIds } = checklist
      const group = await readGroupView(db, groupId, memberId, stepIds, now)
      const me = group?.members.find((one) => one.you)
      if (!group || !me) return []
      const done = new Set(me.done)
      const next = stepIds.findIndex((id) => !done.has(id))
      return [
        {
          id: groupId,
          checklist: { slug, name },
          others: group.members.filter((one) => !one.you).map((one) => one.name),
          step: premium && next >= 0 ? next + 1 : null,
        },
      ]
    }),
  )
  return groups.flat()
}

export async function readMemberSummary(
  db: Drizzle,
  viewer: { memberId: string; premium: boolean },
  now: Date,
  {
    env = process.env,
    checklistOf = readChecklistInfo,
    guidesOf,
  }: {
    env?: Record<string, string | undefined>
    checklistOf?: (id: number) => Promise<ChecklistInfo | null>
    guidesOf?: (ids: number[]) => Promise<SavedGuideInfo[]>
  } = {},
) {
  const { memberId, premium } = viewer
  const at = now.getTime()
  const [board, trades, groups, guides] = await Promise.all([
    boardEnabled(env)
      ? Promise.all([
          myPosts(db, memberId, at),
          unreadReplies(db, memberId, at),
          unseenGroups(db, memberId, at),
        ]).then(([posts, replies, added]) => ({ posts, replies, added }))
      : null,
    tradesEnabled(env)
      ? Promise.all([
          myTrades(db, memberId, now, TRADES_READ),
          unseenTrades(db, memberId, now),
        ]).then(([{ trades: list }, news]) => ({ trades: list, news }))
      : null,
    groupsFor(db, viewer, now, checklistOf),
    // Guardar es de Premium: sin él, la tarjeta enseña su candado.
    premium ? listSavedGuides(db, viewer, guidesOf) : [],
  ])
  return { board, trades, groups, guides }
}
