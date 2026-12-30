import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

import type { NotesIsland } from '@/components/game/notes/NotesIsland'

import { isPremium, type Member } from './account-member'

// Los huecos que las páginas dejan a quien tiene sesión («Guardar», las notas, «Encima del juego»,
// el tablero y los intercambios). Cada trozo baja solo si la página tiene su hueco: una visita sin
// cuenta no baja nada. El botón vive en el layout y sigue montado al navegar con `next/link`, así
// que los huecos se buscan otra vez en cada ruta.

/** Lo que va en los huecos de la página abierta. */
export function usePageSlots(member: Member): ReactNode {
  const pathname = usePathname()
  // Las notas de la guía abierta (PREM-12): su módulo solo baja si la página tiene el hueco.
  const [notes, setNotes] = useState<{ Island: typeof NotesIsland; mount: HTMLElement } | null>(
    null,
  )
  // «Guardar» en la cabecera de la guía (PREM-14): su trozo baja solo si la página tiene el hueco.
  // Se busca otra vez en cada ruta (`pathname`): con `next/link` la cabecera no se vuelve a montar.
  const [save, setSave] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Encima del juego» en la guía (PREM-5) y en la checklist (checklist-encima): solo con
  // Premium, y su trozo baja solo si la página tiene el hueco. Como `save`, se busca en cada ruta.
  const [gameOverlay, setGameOverlay] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Buscar gente» en los pasos y en las guías (C1): su trozo baja solo con el tablero encendido y
  // si la página tiene el hueco. Como `save`, se busca en cada ruta.
  const [board, setBoard] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Cambiar almas» en la lista del Ocre (C2): como `board`, con los intercambios encendidos.
  const [trades, setTrades] = useState<{ path: string; node: ReactNode } | null>(null)

  // Las notas en los pasos (PREM-12): la guía ISR deja un hueco `[data-notes]` y este botón,
  // que solo existe con sesión, trae la isla. Así una visita sin cuenta no baja nada de notas.
  // El botón vive en el layout y sigue montado al navegar: el hueco se busca en cada página.
  useEffect(() => {
    const mount = document.querySelector<HTMLElement>('[data-notes]')
    if (!mount) return
    let alive = true
    void import('@/components/game/notes/NotesIsland').then((m) => {
      if (alive) setNotes({ Island: m.NotesIsland, mount })
    })
    return () => {
      alive = false
    }
  }, [pathname])

  // Sincroniza con el DOM de la página: busca el hueco «Guardar» que pinta QuestHeader y baja su trozo.
  useEffect(() => {
    const slot = document.querySelector<HTMLElement>('[data-save-guide]')
    if (!slot) return
    let alive = true
    void import('@/components/offline/SaveGuide').then((m) => {
      if (alive) {
        setSave({ path: pathname, node: <m.SaveGuidePortal slot={slot} plan={member.plan} /> })
      }
    })
    return () => {
      alive = false
    }
  }, [pathname, member.plan])

  // «Encima del juego»: el hueco de la cabecera de la guía, el de la franja de la checklist, el de
  // la franja del Ocre o el de la llegada de un Dofus y, con Premium, el botón. El título sale del
  // h1 de la página.
  useEffect(() => {
    if (!isPremium(member)) return
    const guide = document.querySelector<HTMLElement>('[data-overlay-guide]')
    const checklist = document.querySelector<HTMLElement>('[data-overlay-checklist]')
    const souls = document.querySelector<HTMLElement>('[data-overlay-souls]')
    const dofus = document.querySelector<HTMLElement>('[data-overlay-dofus]')
    const slot = guide ?? checklist ?? souls ?? dofus
    if (!slot) return
    let alive = true
    void import('@/components/game/overlay/OverlayPortal').then((m) => {
      if (!alive) return
      const title = document.querySelector('h1')?.textContent ?? ''
      const node =
        slot === guide ? (
          <m.OverlayPortal slot={slot} title={title} />
        ) : slot === checklist ? (
          <m.ChecklistOverlayPortal slot={slot} title={title} />
        ) : slot === souls ? (
          <m.SoulsOverlayPortal slot={slot} title={title} />
        ) : (
          <m.DofusOverlayPortal slot={slot} title={title} />
        )
      setGameOverlay({ path: pathname, node })
    })
    return () => {
      alive = false
    }
  }, [pathname, member])

  // Sincroniza con el DOM de la página: busca los huecos del tablero, en los pasos de una checklist o
  // en la cabecera de una guía, y baja su trozo. Apagado, /api/me no trae `board` y no se baja nada.
  useEffect(() => {
    const { board } = member
    if (!board || !document.querySelector('[data-board-checklist], [data-board-guide]')) {
      return
    }
    let alive = true
    void import('@/components/board/BoardSlots').then((m) => {
      if (!alive) return
      const node = (
        <m.BoardSlots
          premium={isPremium(member)}
          unread={board.unread}
          profiles={member.profiles}
          levels={board.levels}
        />
      )
      setBoard({ path: pathname, node })
    })
    return () => {
      alive = false
    }
  }, [pathname, member])

  // Sincroniza con el DOM de la página: busca el hueco de los intercambios en la lista del Ocre y baja
  // su trozo. Apagados, /api/me no trae `trades` y no se baja nada.
  useEffect(() => {
    const news = member.trades
    const slot = news && document.querySelector<HTMLElement>('[data-trades]')
    if (!slot) return
    let alive = true
    void import('@/components/trades/TradeSlot').then((m) => {
      if (!alive) return
      const node = <m.TradeSlot slot={slot} premium={isPremium(member)} news={news} />
      setTrades({ path: pathname, node })
    })
    return () => {
      alive = false
    }
  }, [pathname, member])

  return (
    <>
      {notes && notes.mount.isConnected && (
        <notes.Island
          key={pathname}
          guideId={Number(notes.mount.dataset.notes)}
          mount={notes.mount}
        />
      )}
      {save?.path === pathname && save.node}
      {gameOverlay?.path === pathname && gameOverlay.node}
      {board?.path === pathname && board.node}
      {trades?.path === pathname && trades.node}
    </>
  )
}
