import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { agoText } from '@/components/board/ago'
import { Face } from '@/components/board/Face'
import { call } from '@/components/game/comments/call'
import { OptionsMenu, type MenuOption } from '@/components/game/OptionsMenu'
import { copyText } from '@/components/ui/copy-text'
import { dots } from '@/lib/text/dots'

import { Ask, blockPerson } from './Ask'
import type { TradeEnv } from './env'
import { errorText, isTalking } from './logic'
import { markRead, useLive } from './news'
import { Failed, Loading } from './parts'
import { personStrings } from './person-strings'
import { applyProgress, pullProgress, sendProgress } from './progress'
import { refreshNews } from './refresh-news'
import { tradeStrings } from './strings'
import { tradeDetailStrings as s } from './trade-strings'
import { canStill, eventText, firstNew, mergeTrade, withOlder } from './trade-logic'
import { TradeSay } from './TradeSay'
import { TradeSide } from './TradeSide'
import { askOf, Effects, StateBox } from './TradeState'
import type { TradeReport } from './TradeReport'
import type { Action, Asked, SoulChange, TradeDetail, TradeEvent, WriteAnswer } from './types'

// Un intercambio y su conversación (DESIGN.md, Soul trades): en qué va, qué hacer, los dos lados y lo
// que se ha dicho. Se baja al abrir el primero (later.tsx).

type Loaded = { trade: TradeDetail; now: number } | 'error' | 'gone'
const tradeOf = (loaded: Loaded | null) =>
  loaded && typeof loaded === 'object' ? loaded.trade : null

type Asking = { what: Asked | 'block'; round: number; opener: HTMLElement | null }

/** Lo que cambia la lista del Ocre de quien lo hace. */
const COUNTS: readonly Action[] = ['confirm', 'undo']

export type TradeProps = { env: TradeEnv }

export function Trade({ env }: TradeProps) {
  const { view, first, say, go, changed } = env
  const id = view.trade
  const url = `/api/intercambios/${id}`
  const [loaded, setLoaded] = useState<Loaded | null>(() =>
    first?.id === id ? { trade: first, now: Date.now() } : null,
  )
  const [attempt, setAttempt] = useState(0)
  /** Hasta dónde se había leído al llegar: después va la línea de «Nuevo». */
  const [seenAt, setSeenAt] = useState<string | null>(null)
  const [asking, setAsking] = useState<Asking | null>(null)
  /** Cuántas preguntas se quitaron solas. */
  const [dropped, setDropped] = useState(0)
  /** Lo que quien ya confirmó no puede deshacer: el intercambio desapareció. */
  const [lost, setLost] = useState<SoulChange[]>([])
  const [reporting, setReporting] = useState<{
    Dialog: typeof TradeReport
    event?: TradeEvent
    opener: HTMLElement | null
    key: number
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [older, setOlder] = useState<'idle' | 'loading' | 'error'>('idle')
  const root = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  // A dónde llevar la vista cuando se pinte lo que acaba de llegar.
  const scroll = useRef<'start' | 'sent' | null>('start')
  // Cuántas veces se enseñó algo: lo que se pidió antes de la última puede no traerlo.
  const shows = useRef(0)
  /** Lo último que llegó en vivo fue una contraoferta, y ya se dijo. */
  const countered = useRef(false)

  const trade = tradeOf(loaded)
  // Se cerró o cambió la oferta con la pregunta abierta: ya no es sobre lo que hay.
  if (
    asking &&
    trade &&
    asking.what !== 'block' &&
    !(asking.round === trade.round && canStill(asking.what, trade))
  ) {
    setAsking(null)
    setDropped(dropped + 1)
  }
  // Devuelve el foco del navegador, que estaba en esa pregunta.
  useEffect(() => {
    if (dropped > 0) title.current?.focus({ preventScroll: true })
  }, [dropped])

  /** Enseña lo que mandó el servidor y, si trae algo sin leer, lo da por leído: `false` si no pudo. */
  const show = async (fresh: TradeDetail) => {
    shows.current += 1
    setLoaded((old) => ({ trade: mergeTrade(tradeOf(old), fresh), now: Date.now() }))
    setSeenAt((before) => before ?? fresh.seenAt)
    const until = fresh.events.at(-1)?.at
    if (!until || (fresh.seenAt && Date.parse(until) <= Date.parse(fresh.seenAt))) return
    const { status } = await call(`${url}/visto`, { method: 'POST', body: { until } })
    if (status === 204 && fresh.unread) {
      markRead()
      changed()
    }
    return status === 204
  }

  /** `false` si no se pudo releer. `live`: lo pidió el canal en vivo. `undone`: se acaba de deshacer. */
  const reload = async ({ live = false, undone = false } = {}): Promise<boolean | void> => {
    const turn = shows.current
    const { status, data } = await call<{ trade: TradeDetail }>(url)
    // Se cerró mientras llegaba: nadie lo ha leído.
    if (trade && !root.current?.getClientRects().length) return
    if (turn !== shows.current) return reload({ live, undone })
    if (status === 200 && data) {
      // Lo que toca decidir está arriba, y quizá se esté leyendo el final.
      countered.current =
        live && !!trade && data.trade.round > trade.round && data.trade.turn === 'me'
      if (countered.current) say(s.countered(data.trade.person.name))
      return show(data.trade)
    }
    if (status === 404) {
      if (trade?.canUndo && !undone) setLost(trade.changes)
      return setLoaded('gone')
    }
    setLoaded((old) => (tradeOf(old) ? old : 'error'))
    return false
  }
  useLive('conversation', (changes, follow) => {
    if (changes && !changes.has(id)) return
    const below = (text: string) => countered.current || say(text)
    if (!trade || follow(root.current, below)) return reload({ live: true })
  })

  const start = useEffectEvent(() => {
    // Lo recién enviado ya llegó entero, y lo escribió quien mira: no hay nada que dar por leído.
    if (!trade) void reload()
  })
  // Sincroniza con la red: pide el intercambio al abrirlo, si no llegó ya, y en cada intento.
  useEffect(() => {
    start()
  }, [attempt])

  const ends = trade && (trade.state === 'open' || trade.state === 'accepted') && trade.expiresAt
  const end = useEffectEvent(() => void reload())
  // Un temporizador del navegador: al vencer se relee, una vez, y lo que ya no se puede hacer se va.
  useEffect(() => {
    if (!ends) return
    const due = () => {
      if (document.visibilityState === 'visible') return end()
      // Tapada no se lee nada: se relee al volver.
      document.addEventListener('visibilitychange', due, { once: true })
    }
    const timer = setTimeout(due, Math.max(0, Date.parse(ends) - Date.now()) + 1000)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', due)
    }
  }, [ends])

  // Sincroniza el desplazamiento con lo recién pintado: al llegar, lo nuevo, salvo que toque decidir,
  // que está arriba; al escribir, lo que se acaba de enviar.
  useEffect(() => {
    if (!trade || !scroll.current) return
    const sent = scroll.current === 'sent'
    scroll.current = null
    const events = root.current?.querySelectorAll('.tb-msg, .tb-line')
    const target = sent
      ? events?.[events.length - 1]
      : trade.turn !== 'me' && root.current?.querySelector('.tb-new')
    if (!target) return
    const smooth = sent && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const y = scrollY
    target.scrollIntoView({
      block: sent ? 'nearest' : 'start',
      behavior: smooth ? 'smooth' : 'instant',
    })
    // Con la lista al lado, lo que se desliza es la conversación: la página no se mueve sola.
    if (!sent && matchMedia('(min-width: 64rem)').matches) {
      scrollTo({ top: y, behavior: 'instant' })
    }
  }, [trade])

  if (loaded === null) return <Loading>{tradeStrings.opening}</Loading>
  if (loaded === 'error') {
    return (
      <Failed
        text={s.failed}
        onRetry={() => {
          setLoaded(null)
          setAttempt(attempt + 1)
        }}
      />
    )
  }
  const leave = () => go({ trade: '', counter: false, person: '' })
  if (loaded === 'gone') {
    return (
      <div className="empty empty--act tb-empty" role="alert">
        <p>
          <b>{s.gone}</b> {lost.length > 0 && s.lost}
        </p>
        {lost.length > 0 && (
          <ul className="it-eff" role="list">
            {lost.map(({ monsterId, before }) => (
              <li key={monsterId}>
                <span>{env.souls.get(monsterId).name}</span>
                <b>{before || s.none}</b>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="tb-btn" onClick={leave}>
          {tradeStrings.back}
        </button>
        {lost.length > 0 && env.listHref && (
          // Navegación completa: next/link no está en el trozo del panel.
          <a className="tb-btn" href={env.listHref}>
            {tradeStrings.souls.toList}
          </a>
        )}
      </div>
    )
  }

  const { now } = loaded
  const { trade: shown } = loaded
  const { person } = shown
  const { name } = person

  const run = async (action: Action) => {
    if (busy) return
    setBusy(true)
    setError('')
    const counts = COUNTS.includes(action)
    // El servidor cuenta con lo que tiene guardado: antes va lo marcado que aún no salió.
    if (counts) await sendProgress()
    const { status, data } = await call<WriteAnswer>(`${url}/estado`, {
      method: 'POST',
      body: { round: shown.round, action },
    })
    setAsking(null)
    const saved = status >= 200 && status < 300
    if (saved) {
      applyProgress(data?.progress)
      say(action === 'accept' ? s.done.accept(name) : s.done[action])
    } else setError(errorText(status, data?.error))
    // Sin respuesta entera no se sabe si se guardó: la lista del servidor es la que vale.
    if (counts && (saved ? !data : status === 0 || status >= 500)) await pullProgress()
    if (data?.trade) void show(data.trade)
    else await reload({ undone: saved && action === 'undo' })
    if (saved || status === 409 || status === 404) {
      changed()
      void refreshNews()
    }
    setBusy(false)
    title.current?.focus({ preventScroll: true })
  }

  const ask = async (
    what: Asked | 'block',
    opener = document.activeElement as HTMLElement | null,
  ) => {
    setError('')
    if (what === 'confirm') {
      // Dice cómo queda la lista: con lo que se marcó hace un momento también.
      setBusy(true)
      await sendProgress()
      await reload()
      setBusy(false)
    }
    setAsking({ what, round: shown.round, opener })
  }
  const block = async () => {
    setBusy(true)
    const failed = await blockPerson(env, person)
    setBusy(false)
    if (!failed) return
    setAsking(null)
    setError(failed)
  }
  const copy = () =>
    void copyText(name, { copied: s.done.copied(name), failed: s.done.notCopied(name) })

  // Reportar es raro: su diálogo se baja al usarlo.
  const openReport = async (event: TradeEvent | undefined, opener: HTMLElement | null) => {
    setError('')
    try {
      const { TradeReport: Dialog } = await import('./TradeReport')
      setReporting((before) => ({ Dialog, event, opener, key: (before?.key ?? 0) + 1 }))
    } catch {
      setError(personStrings.report.unopened)
    }
  }
  const options = (reported: boolean): MenuOption[] => [
    {
      id: 'report',
      label: reported ? personStrings.menu.reported : personStrings.menu.report,
      disabled: reported,
    },
    { id: 'block', label: personStrings.menu.block(name), danger: true },
  ]
  const pick = (option: string, opener: HTMLElement | null, event?: TradeEvent) =>
    void (option === 'report' ? openReport(event, opener) : ask('block', opener))

  const showOlder = async () => {
    if (!shown.before || older === 'loading') return
    setOlder('loading')
    const from = shown.before
    const query = new URLSearchParams({ before: from })
    const { status, data } = await call<{ trade: TradeDetail }>(`${url}?${query}`)
    if (status !== 200 || !data) return setOlder('error')
    setOlder('idle')
    // Va encima de lo que haya ahora: entretanto pudo llegar algo.
    setLoaded((old) =>
      old && typeof old === 'object' && old.trade.before === from
        ? { ...old, trade: withOlder(old.trade, data.trade) }
        : old,
    )
  }

  const newFrom = firstNew(shown.events, seenAt)
  const other = shown.me.id !== env.character.id
  const [text, yes] =
    asking === null
      ? []
      : asking.what === 'block'
        ? [
            shown.canUndo && shown.changes.length > 0
              ? `${personStrings.block.ask(name)} ${personStrings.block.keeps}`
              : personStrings.block.ask(name),
            personStrings.block.yes,
          ]
        : askOf(asking.what, shown, env)

  return (
    <div className="tb-th" ref={root}>
      <div className="it-who">
        <Face person={person} size="md" />
        <div>
          <h3 className="tb-th__t" ref={title} tabIndex={-1}>
            {s.title(name)}
          </h3>
          <p>{dots([person.breed, shown.server, other && s.with(shown.me.name)])}</p>
        </div>
        <OptionsMenu
          prefix="tb"
          id={shown.id}
          label={personStrings.menu.label(name)}
          options={options(shown.reported)}
          onPick={pick}
        />
      </div>

      {error && (
        <p className="tb-err" role="alert">
          {error}
        </p>
      )}
      {asking ? (
        <Ask
          key={asking.what}
          text={text!}
          yes={yes!}
          tone={asking.what === 'accept' || asking.what === 'confirm' ? 'primary' : 'danger'}
          busy={busy}
          onBack={() => {
            setAsking(null)
            const { opener } = asking
            // El botón vuelve a pintarse al quitar la pregunta: si ya no es el mismo, el título.
            requestAnimationFrame(() =>
              (opener?.isConnected ? opener : title.current)?.focus({ preventScroll: true }),
            )
          }}
          onYes={() => void (asking.what === 'block' ? block() : run(asking.what))}
        >
          {asking.what === 'confirm' && <Effects trade={shown} env={env} />}
        </Ask>
      ) : (
        <StateBox
          trade={shown}
          env={env}
          now={now}
          busy={busy}
          ask={(what) => void ask(what)}
          undo={() => void run('undo')}
          counter={() => go({ counter: true })}
          copy={copy}
          again={() => go({ trade: '', counter: false, person: person.id, soul: 0 })}
        />
      )}

      <div className="it-two">
        <TradeSide env={env} trade={shown} side="gets" />
        <TradeSide env={env} trade={shown} side="gives" />
      </div>

      <h3 className="it-h it-h--talk">
        {s.talk.title}
        <small>{s.talk.who(name)}</small>
      </h3>
      {shown.before && (
        <div className="tb-more-posts">
          {older === 'error' && (
            <p className="tb-err" role="alert">
              {s.failed}
            </p>
          )}
          <button
            type="button"
            className="tb-btn"
            aria-disabled={older === 'loading'}
            onClick={() => void showOlder()}
          >
            {older === 'loading' ? s.talk.loadingMore : s.talk.before}
          </button>
        </div>
      )}
      <ol
        className="tb-msgs"
        aria-label={s.talk.title}
        aria-live="polite"
        aria-relevant="additions"
      >
        {shown.events.flatMap((event) => {
          const mark =
            event.id === newFrom
              ? [
                  <li key="new" className="tb-new">
                    <span>{s.talk.news}</span>
                  </li>,
                ]
              : []
          const time = <time dateTime={event.at}>{agoText(event.at, now)}</time>
          const line = eventText(event, shown, env.souls)
          const said = line
            ? [
                <li key={`${event.id}:line`} className="tb-line">
                  {line}
                  {'\u00a0· '}
                  {time}
                </li>,
              ]
            : []
          // Una oferta sin mensaje, o uno que se quitó, no trae texto.
          if (event.body === null) return [...mark, ...said]
          const own = event.by === 'me'
          return [
            ...mark,
            ...said,
            <li key={event.id} className="tb-msg" data-me={own ? '' : undefined}>
              {!own && <Face person={person} size="sm" />}
              <div className="tb-msg__x">
                <p className="tb-msg__w">
                  <b>{own ? s.talk.you : name}</b>
                  <span>{time}</span>
                </p>
                <p className="tb-msg__b">{event.body}</p>
                {event.reported && <p className="tb-msg__r">{personStrings.menu.reported}</p>}
              </div>
              {!own && (
                <OptionsMenu
                  prefix="tb"
                  id={event.id}
                  label={personStrings.menu.label(personStrings.menu.message(name))}
                  options={options(event.reported)}
                  onPick={(option, opener) => pick(option, opener, event)}
                />
              )}
            </li>,
          ]
        })}
      </ol>
      {isTalking(shown) ? (
        <TradeSay
          trade={shown}
          onSent={(answer) => {
            scroll.current = 'sent'
            // Lo que ya estaba a la vista deja de ser nuevo.
            const last = shown.events.at(-1)
            if (last) setSeenAt(last.at)
            changed()
            void (answer?.trade ? show(answer.trade) : reload())
          }}
          onRefused={() => void reload()}
        />
      ) : (
        <p className="tb-quiet">{s.talk.closed}</p>
      )}

      {/* Cerrado sigue en el DOM, para verlo salir; el siguiente es otro. */}
      {reporting && (
        <reporting.Dialog
          key={reporting.key}
          person={person}
          body={reporting.event?.body ?? null}
          onClose={() => reporting.opener?.focus()}
          onSend={async (reason) => {
            const { status, data } = await call(`${url}/reporte`, {
              method: 'POST',
              body: { reason, eventId: reporting.event?.id },
            })
            if (status === 429) return personStrings.report.limit
            if (status !== 204) return errorText(status, data?.error)
            say(personStrings.report.thanks)
            void reload()
          }}
        />
      )}
    </div>
  )
}
