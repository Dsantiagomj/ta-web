import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

import { useNews } from '@/components/board/use-news'
import { useTradeNews } from '@/components/trades/use-news'

import type { Member } from './account-member'
import { BOARD, SUMMARY, TRADES } from './account-links'

/**
 * Los avisos de lo último sin ver, del tablero y de los intercambios, en cualquier página menos en
 * las que ya lo enseñan: la suya y «Resumen» («Pendiente de ti»).
 */
export function useNotices(member: Member): ReactNode {
  const pathname = usePathname()
  // «Bruma te respondió» (C1): la última respuesta sin leer.
  const [reply, setReply] = useState<ReactNode>(null)
  // «Bruma aceptó tu oferta» (C2).
  const [traded, setTraded] = useState<ReactNode>(null)

  // Baja el aviso de lo último sin ver del tablero: solo si hay algo.
  const { latest, added } = useNews(member.board) ?? {}
  const boarding = pathname === BOARD || pathname === SUMMARY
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

  // Baja el aviso de lo último sin ver de los intercambios.
  const trade = useTradeNews(member.trades)?.latest
  const trading = pathname === TRADES || pathname === SUMMARY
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
