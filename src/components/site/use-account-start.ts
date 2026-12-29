import { type ReactNode, useEffect } from 'react'

import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { type Characters, readCharacters } from '@/lib/checklists/progress/character'
import { hasOfflineState } from '@/lib/offline/device'
import { whenFound } from '@/lib/site/when-found'

import { isPremium, type Member } from './account-member'

/** Lo que esperan los avisos en vivo tras cargar la página. */
const LIVE_WAIT_MS = 3000

/** Lo que pintan las misiones hechas (quest-done-island.ts) y, de eso, lo de «Mi equipo». */
const TEAM = '.qd[data-qdone], li.lq__item[data-q]'
const QUESTS = `${TEAM}, li.row[data-q], .dcard-cell[data-q], .mt-who`

/**
 * Lo que arranca una sesión en cualquier página, cada cosa en su trozo: la sincronización, las
 * guías sin conexión, lo de Premium y los avisos en vivo. La sincronización deja en `setOverlay` lo que
 * pinta en la página, y al acabar se vuelven a leer los personajes.
 */
export function useAccountStart(
  member: Member,
  characters: Characters | null,
  setOverlay: (overlay: ReactNode) => void,
  setCharacters: (characters: Characters | null) => void,
) {
  // Sincroniza el progreso del navegador con la cuenta (PROG-5), un sistema fuera de React: el
  // botón solo existe con sesión, así que al montarse pide el trozo de la sincronización y la
  // arranca. Sin sesión o con las cuentas apagadas ese código no se baja.
  useEffect(() => {
    void import('@/lib/progress-sync/start')
      .then((m) => m.startProgressSync(member, setOverlay))
      .then(() => setCharacters(readCharacters(safeStorage)))
    // Las guías sin conexión (PREM-14): con Premium baja las copias; sin él, borra las que queden.
    if (member.plan === 'premium' || hasOfflineState()) {
      void import('@/lib/offline/start').then((m) => m.startOffline(member))
    }
  }, [member, setOverlay, setCharacters])

  // Premium: las checklists se comparten. Sigue el progreso guardado en el navegador, un sistema fuera
  // de React, para juntar lo que cada una guardó aparte.
  useEffect(() => {
    const storage = isPremium(member) && localStore()
    if (!storage) return
    let stop: (() => void) | undefined
    let alive = true
    void import('@/lib/progress-sync/join').then((m) => {
      if (alive) stop = m.startJoin(storage)
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [member])

  // Premium: las misiones se marcan como hechas en toda la web (QUEST-1..3). Las islas solo
  // bajan aquí, con sesión Premium y en una página que tenga misiones: a los demás no les cuesta nada.
  useEffect(() => {
    if (!isPremium(member)) return
    // PREM-8: apunta lo último que toca el personaje, para «Seguir donde ibas».
    void import('@/components/game/resume-island').then((m) => m.startResume())
    return whenFound(
      QUESTS,
      () => void import('@/components/game/quest-done-island').then((m) => m.startQuestDone()),
    )
  }, [member])

  // «Mi equipo» (PREM-9): lo que hicieron tus otros personajes. Con uno solo no hay nada que pintar.
  const team = isPremium(member) && (characters?.list.length ?? 0) > 1
  useEffect(() => {
    if (!team) return
    return whenFound(
      TEAM,
      () => void import('@/components/game/team-island').then((m) => m.startTeam()),
    )
  }, [team])

  // Sincroniza con el servidor: lo que cambia en el tablero y en los intercambios llega sin recargar
  // (C1, C2), por una sola conexión. Su trozo baja solo si el servidor avisa, y con la página ya
  // cargada, para no competir con ella.
  useEffect(() => {
    const { board, trades } = member
    if (!board?.live && !trades?.live) return
    let stop: (() => void) | undefined
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const start = () => {
      timer = setTimeout(async () => {
        // Sin red, la página se queda como sin el canal.
        const parts = await import('@/components/live/parts').catch(() => null)
        if (alive) stop = parts?.startLiveParts(member)
      }, LIVE_WAIT_MS)
    }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => {
      alive = false
      clearTimeout(timer)
      window.removeEventListener('load', start)
      stop?.()
    }
  }, [member])
}
