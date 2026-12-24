import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

import { useNews } from '@/components/board/use-news'
import { useTradeNews } from '@/components/trades/use-news'

import type { Member } from './account-member'
import { BOARD, TRADES } from './account-links'

/** Los avisos de lo último sin ver, del tablero y de los intercambios, en cualquier página. */
export function useNotices(member: Member): ReactNode {
  const pathname = usePathname()
  // «Bruma te respondió» (C1): la última respuesta sin leer, en cualquier página menos el tablero.
  const [reply, setReply] = useState<ReactNode>(null)
  // «Bruma aceptó tu oferta» (C2): en cualquier página menos la de los intercambios.
  const [traded, setTraded] = useState<ReactNode>(null)

  // Baja el aviso de lo último sin ver del tablero: solo si hay algo, y no en el propio tablero.
  const { latest, added } = useNews(member.board) ?? {}
  const boarding = pathname === BOARD
  useEffect(() => {
    if (!(latest || added) || boarding) return
    let alive = true
    void import('@/components/board/ReplyNotice').then((m) => {
      if (alive) setReply(<m.ReplyNotice latest={latest} added={added} />)
    })
    return () => {
      alive = false
    }
  }, [latest, added, boarding])

  // Baja el aviso de lo último sin ver de los intercambios, y no en su propia página.
  const trade = useTradeNews(member.trades)?.latest
  const trading = pathname === TRADES
  useEffect(() => {
    if (!trade || trading) return
    let alive = true
    void import('@/components/trades/TradeNotice').then((m) => {
      if (alive) setTraded(<m.TradeNotice latest={trade} />)
    })
    return () => {
      alive = false
    }
  }, [trade, trading])

  return (
    <>
      {!boarding && reply}
      {!trading && traded}
    </>
  )
}
