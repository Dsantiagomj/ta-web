import { Ping } from '@/components/board/Ping'
import { TRADES_SEEN_KEY } from '@/lib/browser-storage/board-keys'
import type { MeTrade } from '@/lib/site/me'

import { tradeNoticeStrings as s } from './notice-strings'
import { tradesHref } from './trades-url'
import { forgetWay } from './way-back'

// «Bruma aceptó tu oferta»: lo último sin ver de los intercambios (DESIGN.md, Soul trades). Lo traen
// /api/me y el canal en vivo (live.ts), y se baja solo si hay algo que decir.

const kinds: Record<string, readonly [(name: string) => string, string] | undefined> = s.kinds

export function TradeNotice({ latest }: { latest: MeTrade }) {
  // Algo que esta página todavía no sabe decir: no sale, y se ve en «Mis cambios».
  const said = kinds[latest.kind]
  const all = said
    ? [
        {
          id: latest.id,
          head: latest.head,
          title: said[0](latest.name),
          text: said[1] || (latest.body ?? ''),
          href: tradesHref({ tab: 'mine', trade: latest.trade }),
        },
      ]
    : []
  return <Ping all={all} seenKey={TRADES_SEEN_KEY} strings={s} onOpen={forgetWay} />
}
