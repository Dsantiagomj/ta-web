'use client'

import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'

import { call } from '@/components/game/comments/call'
import { StaticImg } from '@/components/site/StaticImg'
import type { MeProfile } from '@/lib/site/me'

import type { BoardPanelProps } from './BoardPanel'
import { boardButtonStrings as s } from './button-strings'
import { buttonText } from './button-text'
import type { BoardPlace, BoardSummary, PlaceSummary } from './types'

import './board-button.css'

// El botón «Buscar gente» en cada paso de una checklist y en la guía de una misión (C1; DESIGN.md,
// Notice board). Las páginas son ISR y solo dejan el hueco vacío (`[data-board-step]`,
// `[data-board-guide]`); esto llega con el botón de la cuenta, en su propio trozo, solo con sesión y
// con el tablero encendido. Una petición por página dice qué hay en todos sus pasos, y el panel se
// baja al pulsar el primero.

type Slot = { node: HTMLElement; place: BoardPlace }

const slotsNow = (): Slot[] =>
  [...document.querySelectorAll<HTMLElement>('[data-board-step], [data-board-guide]')].map(
    (node) => {
      const { boardStep, boardGuide } = node.dataset
      return {
        node,
        place: boardStep ? { kind: 'step', ref: boardStep } : { kind: 'guide', ref: boardGuide! },
      }
    },
  )

/** La parte de la checklist donde van los pasos, con su slug. */
const stepsPane = () => document.querySelector<HTMLElement>('[data-board-checklist]')

/** El hueco del paso abierto; en una guía, el único que hay. */
const openSlot = (slots: Slot[]) =>
  slots.find(({ node }) => node.closest('.ck-step[data-open]')) ??
  slots.find(({ place }) => place.kind === 'guide')

/** Lo que se sabe de los sitios de la página: sin pedir, sin tablero aquí, o lo que hay. */
type Known = BoardSummary | 'none' | null

function BoardButton({
  place,
  summary,
  expanded,
  busy,
  onOpen,
}: {
  place: BoardPlace
  summary: PlaceSummary | undefined
  expanded: boolean
  busy: boolean
  onOpen: () => void
}) {
  const text = buttonText(summary)
  const faces = summary?.faces.filter((face) => face !== null) ?? []
  return (
    <button
      type="button"
      className="tb-open"
      aria-haspopup="dialog"
      aria-expanded={expanded}
      aria-busy={busy || undefined}
      aria-label={`${text} ${s.for[place.kind]}`}
      onClick={onOpen}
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
        <StaticImg src="/img/game/tablero.webp" width={64} height={64} />
      )}
      <span>{text}</span>
      {summary?.unread && <i className="tb-dot" />}
    </button>
  )
}

export function BoardSlots({
  premium,
  unread: unreadAtLoad,
  profiles,
  levels,
}: {
  premium: boolean
  /** En cuántas de sus conversaciones hay respuestas sin leer. */
  unread: number
  profiles: MeProfile[]
  levels: Record<string, number>
}) {
  const [unread, setUnread] = useState(unreadAtLoad)
  const [slots, setSlots] = useState(slotsNow)
  const [known, setKnown] = useState<Known>(null)
  const [Panel, setPanel] = useState<ComponentType<BoardPanelProps> | null>(null)
  const [place, setPlace] = useState<BoardPlace | null>(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const latest = useRef(slots)

  const refresh = useCallback(async () => {
    const checklist = stepsPane()?.dataset.boardChecklist
    const guide = document.querySelector<HTMLElement>('[data-board-guide]')?.dataset.boardGuide
    if (!checklist && !guide) return
    const query: Record<string, string> = checklist ? { checklist } : { guide: guide! }
    const { status, data } = await call<BoardSummary>(
      `/api/tablero/resumen?${new URLSearchParams(query)}`,
    )
    if (status === 200 && data) setKnown(data)
    // Una página sin publicar o una sesión que ya no está: aquí no hay tablero.
    else if (status === 401 || status === 404) setKnown('none')
    // Con cualquier otro fallo el botón sale igual, y el panel dirá que no cargó.
    else setKnown((before) => before ?? { server: null, places: {} })
  }, [])

  // Sincroniza con la red: pide una vez lo que hay en los sitios de la página.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  // Sincroniza con el DOM de la checklist: su isla trae los pasos al abrirlos, así que los huecos
  // aparecen después, y el panel abierto sigue al paso que se elige.
  useEffect(() => {
    const pane = stepsPane()
    if (!pane) return
    const observer = new MutationObserver(() => {
      const now = slotsNow()
      const before = latest.current
      if (now.length !== before.length || now.some(({ node }, i) => node !== before[i]?.node)) {
        latest.current = now
        setSlots(now)
      }
      const current = openSlot(now)
      if (current) setPlace((old) => (old && old.ref !== current.place.ref ? current.place : old))
    })
    observer.observe(pane, { subtree: true, attributes: true, attributeFilter: ['data-open'] })
    return () => observer.disconnect()
  }, [])

  // El aviso de que no se pudo abrir se va solo: sincroniza con el temporizador del navegador.
  useEffect(() => {
    if (!failed) return
    const timer = setTimeout(() => setFailed(false), 4000)
    return () => clearTimeout(timer)
  }, [failed])

  if (known === null || known === 'none') return null

  async function show(at: BoardPlace) {
    if (open) return setOpen(false)
    setLoading(at.ref)
    try {
      const loaded = await import('./BoardPanel')
      setPanel(() => loaded.BoardPanel)
      setPlace(at)
      setOpen(true)
    } catch {
      setFailed(true)
    }
    setLoading(null)
  }

  return (
    <>
      {slots.map(({ node, place: at }) =>
        createPortal(
          <BoardButton
            place={at}
            summary={known.places[at.ref]}
            expanded={open && place?.ref === at.ref}
            busy={loading === at.ref}
            onOpen={() => void show(at)}
          />,
          node,
          at.ref,
        ),
      )}
      {Panel && place && (
        <Panel
          place={place}
          server={known.server}
          premium={premium}
          unread={unread > 0}
          profiles={profiles}
          levels={levels}
          open={open}
          onClose={() => setOpen(false)}
          onChange={() => void refresh()}
          onRead={() => {
            setUnread((before) => Math.max(0, before - 1))
            void refresh()
          }}
          returnFocus={() => openSlot(slotsNow())?.node.querySelector('button')?.focus()}
        />
      )}
      <p role="status" className="toast" data-visible={failed ? '' : undefined}>
        {failed ? s.failed : ''}
      </p>
    </>
  )
}
