import { BOARD_SEEN_KEY } from '@/lib/browser-storage/board-keys'
import type { MeAdded, MeReply } from '@/lib/site/me'

import { boardHref } from './board-url'
import { replyNoticeStrings as s } from './notice-strings'
import { Ping, type PingNews } from './Ping'
import { forgetWay } from './way-back'

// «Kiwi te sumó al grupo» o «Bruma te respondió»: lo último sin ver del tablero (DESIGN.md, Notice
// board). Lo traen /api/me y el canal en vivo (live.ts), y se baja solo si hay algo que decir.

const pingOf = (news: MeAdded | MeReply): PingNews => ({
  id: news.id,
  head: news.head,
  title: 'body' in news ? s.replied(news.name) : s.added(news.name),
  about: news.target,
  text: 'body' in news ? news.body : s.addedHow,
  href: boardHref({ mine: true, post: news.post }),
})

export function ReplyNotice({ latest, added }: { latest?: MeReply; added?: MeAdded }) {
  const all = [added, latest].filter((one) => one !== undefined).map(pingOf)
  return <Ping all={all} seenKey={BOARD_SEEN_KEY} strings={s} onOpen={forgetWay} />
}
