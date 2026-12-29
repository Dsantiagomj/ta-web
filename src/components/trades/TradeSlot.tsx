'use client'

import {
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from 'react'
import { createPortal } from 'react-dom'

import { hasSavedWay } from '@/components/board/saved-way'
import { StaticImg } from '@/components/site/StaticImg'
import { showToast } from '@/components/ui/toast'
import { TRADES_WAY_BACK_KEY } from '@/lib/browser-storage/board-keys'
import { onShownSouls, shownSouls, soulCards } from '@/lib/checklists/progress/souls-shown'

import { tradeButtonStrings as s } from './button-strings'
import { buttonText } from './button-text'
import { clearMarks, paintMarks } from './marks'
import type { News } from './news'
import type { Start, TradePanelProps } from './TradePanel'
import type { TradeSummary } from './types'
import { activeCharacter, useCharacters } from './use-character'
import { useDue } from './use-news'
import { useSummary } from './use-summary'
import { LIST, type View } from './view'
import type { WayBack } from './way-back'

import '@/components/board/board-button.css'
import './trade-button.css'

// «Cambiar almas» en la lista del Ocre y lo que dice cada tarjeta (DESIGN.md, Soul trades). La página
// es ISR y solo deja el hueco vacío (`[data-trades]`); esto llega con el botón de la cuenta, en su
// propio trozo, solo con sesión y con los intercambios encendidos. El panel se baja al pulsarlo.

export function TradeSlot({
  slot,
  premium,
  news,
}: {
  /** El hueco de la franja. */
  slot: HTMLElement
  premium: boolean
  /** Lo que dijo /api/me. */
  news: News
}) {
  const characters = useCharacters()
  const character = characters ? activeCharacter(characters) : undefined
  const [known, refresh] = useSummary(character?.id)
  const owned = useSyncExternalStore(onShownSouls, shownSouls, () => null)
  const cards = useSyncExternalStore(onShownSouls, soulCards, () => 0)
  const due = useDue(news)
  const [Panel, setPanel] = useState<ComponentType<TradePanelProps> | null>(null)
  const [start, setStart] = useState<Start>({ view: LIST, still: false })
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Al cambiar de personaje lo suyo tarda un momento: el botón y el panel siguen ahí.
  const [ready, setReady] = useState(false)
  if (!ready && known !== null) setReady(true)
  const off = !ready || !character || known === 'none'
  const summary: TradeSummary | null = known !== null && typeof known === 'object' ? known : null

  const showSoul = useEffectEvent((soul: number) => void show({ ...LIST, soul }))
  // Sincroniza con las tarjetas de la lista, que son HTML del servidor; `cards`, con las que llegan
  // después.
  useEffect(() => {
    if (off) return clearMarks()
    paintMarks(summary, owned, premium, (soul) => showSoul(soul))
  }, [off, summary, owned, premium, cards])
  // Al irse a otra página, la lista queda como la mandó el servidor.
  useEffect(() => clearMarks, [])

  async function show(view: View, still = false) {
    setLoading(true)
    try {
      const { TradePanel } = await import('./TradePanel')
      setPanel(() => TradePanel)
      setStart({ view, still })
      setOpen(true)
    } catch {
      showToast(s.failed)
    }
    setLoading(false)
  }

  const showBack = useEffectEvent((way: WayBack) => show(way, true))
  const again = useEffectEvent(() => refresh())
  // Sincroniza con la navegación: de vuelta de la página de los intercambios, la lista queda como
  // estaba (come-back.ts).
  useEffect(() => {
    let left = false
    let stop: (() => void) | undefined
    const back = (restored: boolean) => {
      if (!hasSavedWay(TRADES_WAY_BACK_KEY)) return
      void import('./come-back').then(({ backToList }) => {
        if (!left) stop = backToList(slot, restored, showBack, () => setOpen(false)) ?? stop
      })
    }
    back(false)
    const restored = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      // La que el navegador guardó entera no sabe lo que se hizo en la otra página.
      again()
      back(true)
    }
    window.addEventListener('pageshow', restored)
    return () => {
      left = true
      stop?.()
      window.removeEventListener('pageshow', restored)
    }
  }, [slot])

  if (off) return null
  const text = buttonText(summary, premium)
  const faces = summary
    ? (summary.waiting.count > 0 ? summary.waiting.faces : summary.faces).filter(
        (face) => face !== null,
      )
    : []
  return (
    <>
      {createPortal(
        <button
          type="button"
          className="tb-open"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-busy={loading || undefined}
          aria-label={[s.title, text !== s.title && text, due && s.unread]
            .filter(Boolean)
            .join('. ')}
          onClick={() => {
            if (open) return setOpen(false)
            void show({ ...LIST, tab: due ? 'mine' : 'people' })
          }}
        >
          {faces.length > 0 ? (
            <span className="tb-stack">
              {faces.map((face, i) => (
                <span key={i} className="tb-face tb-face--xs">
                  <StaticImg src={face} width={64} height={64} />
                </span>
              ))}
            </span>
          ) : (
            <StaticImg src="/img/game/piedras-de-alma/gigantesca.webp" width={64} height={64} />
          )}
          <span>{text}</span>
          {due && <i className="tb-dot" />}
        </button>,
        slot,
      )}
      {Panel && (
        <Panel
          premium={premium}
          character={character}
          summary={summary}
          due={due}
          start={start}
          open={open}
          onClose={() => setOpen(false)}
          onChange={refresh}
          returnFocus={() => slot.querySelector('button')?.focus({ preventScroll: true })}
        />
      )}
    </>
  )
}
