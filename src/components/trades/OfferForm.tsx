import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent } from 'react'

import { Face } from '@/components/board/Face'
import { useDraft } from '@/components/board/use-draft'
import { call } from '@/components/game/comments/call'
import { OptionsMenu } from '@/components/game/OptionsMenu'
import { MAX_SOULS_PER_SIDE, OFFER_NOTE_MAX_CHARS } from '@/lib/trades/limits'
import { dots } from '@/lib/text/dots'

import { Ask, blockPerson } from './Ask'
import type { TradeEnv } from './env'
import { offerFormStrings as s } from './form-strings'
import {
  amountsOf,
  errorText,
  sameAmounts,
  sideOf,
  suggested,
  totalOf,
  withAmount,
  within,
  type Amounts,
} from './logic'
import { loadOffer, rareFirst, type Offerable } from './offer-options'
import { Failed, Loading } from './parts'
import { personStrings } from './person-strings'
import { PickSide } from './PickSide'
import { refreshNews } from './refresh-news'
import { tradeStrings } from './strings'
import type { Side, WriteAnswer } from './types'

// Armar una oferta o una contraoferta (DESIGN.md, Soul trades): dos lados con sus cantidades y un
// mensaje. Se baja al abrir la primera (later.tsx).

type Fields = { gets: Amounts; gives: Amounts; note: string }

export type OfferFormProps = {
  env: TradeEnv
  /** En la página, con la lista al lado, no hay «Volver» arriba. */
  onCancel?: () => void
}

export function OfferForm({ env, onCancel }: OfferFormProps) {
  const [loaded, setLoaded] = useState<Offerable | 'error' | 'gone' | null>(null)
  const [attempt, setAttempt] = useState(0)

  const load = useEffectEvent(() => loadOffer(env))
  // Sincroniza con la red: pide lo que ofrece la otra persona al abrir y en cada intento.
  useEffect(() => {
    let alive = true
    void load().then((answer) => {
      // Con el formulario a la vista, un fallo al ponerlo al día no lo quita.
      if (alive) setLoaded((old) => (answer === 'error' && old && old !== 'gone' ? old : answer))
    })
    return () => {
      alive = false
    }
  }, [attempt])

  const again = () => setAttempt((before) => before + 1)
  if (loaded === null) return <Loading>{s.loading}</Loading>
  if (loaded === 'error') {
    return (
      <Failed
        text={s.failed}
        onRetry={() => {
          setLoaded(null)
          again()
        }}
      />
    )
  }
  if (loaded === 'gone') {
    return (
      <div className="empty empty--act tb-empty">
        <p>
          <b>{s.gone}</b>
        </p>
        <button
          type="button"
          className="tb-btn"
          onClick={() => env.go({ tab: 'people', soul: 0, trade: '', counter: false, person: '' })}
        >
          {tradeStrings.mine.people}
        </button>
      </div>
    )
  }
  return <Form env={env} offerable={loaded} onReload={again} onCancel={onCancel} />
}

function Form({
  env,
  offerable: { person, seen, trade, me, sides },
  onReload,
  onCancel,
}: {
  env: TradeEnv
  offerable: Offerable
  onReload: () => void
  onCancel?: () => void
}) {
  const id = useId()
  const { souls, premium, view, say, go, changed } = env
  const { name } = person
  // Se propone un cambio parejo con lo que encaja: lo normal es tocar poco.
  const [empty] = useState<Fields>(() => ({
    ...(trade
      ? { gets: amountsOf(trade.gets), gives: amountsOf(trade.gives) }
      : suggested(
          rareFirst(sides.gets.good, souls),
          premium ? rareFirst(sides.gives.good, souls) : [],
          sides.gets.max[view.soul] ? view.soul : 0,
        )),
    note: '',
  }))
  const [draft, change, clear] = useDraft<Fields>(
    trade ? `counter:${trade.id}:${trade.round}` : `trade:${me}:${person.id}:${view.soul}`,
    empty,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [blocking, setBlocking] = useState(false)
  const menu = useRef<HTMLElement | null>(null)

  const chosen = {
    gets: within(draft.gets, sides.gets.max),
    gives: within(draft.gives, sides.gives.max),
  }
  const [gets, gives] = [totalOf(chosen.gets), totalOf(chosen.gives)]
  const same =
    trade !== null &&
    sameAmounts(chosen.gets, amountsOf(trade.gets)) &&
    sameAmounts(chosen.gives, amountsOf(trade.gives))
  const stuck = trade !== null && [sides.gets, sides.gives].some(({ max }) => !totalOf(max))
  const why = stuck ? s.nothing : !gets || !gives ? s.empty : same ? s.same : ''

  const pick = (side: Side) => (
    <PickSide
      side={side}
      name={name}
      premium={premium}
      souls={souls}
      options={sides[side]}
      chosen={chosen[side]}
      was={trade && amountsOf(trade[side])}
      onAmount={(soul, amount) => {
        const next = withAmount(chosen[side], soul, amount)
        if (!next) return say(s.full(MAX_SOULS_PER_SIDE))
        setError('')
        change({ [side]: next })
      }}
    />
  )

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || why) return
    setBusy(true)
    setError('')
    const offer = {
      gets: sideOf(chosen.gets),
      gives: sideOf(chosen.gives),
      ...(draft.note.trim() && { note: draft.note }),
    }
    const { status, data } = await call<WriteAnswer>(
      trade ? `/api/intercambios/${trade.id}/oferta` : '/api/intercambios',
      {
        method: 'POST',
        body: trade ? { ...offer, round: trade.round } : { ...offer, profileId: me, to: person.id },
      },
    )
    setBusy(false)
    const made = data?.id ?? data?.trade?.id
    if (status >= 200 && status < 300 && made) {
      clear()
      say(trade ? s.done.counter(name) : s.done.offer(name))
      changed()
      void refreshNews()
      return go({ trade: made, counter: false, person: '' }, data?.trade)
    }
    const text = errorText(status, data?.error, s.error)
    // Ya había un cambio abierto, o el que se contesta cambió mientras tanto: se enseña cómo está.
    const now = data?.trade
    if (now && data?.error !== 'souls_unavailable' && data?.error !== 'same_offer') {
      say(text)
      changed()
      return go({ trade: now.id, counter: false, person: '' }, now)
    }
    setError(text)
    if (status === 404 || status === 409) onReload()
  }

  return (
    <form method="post" className="it-form" onSubmit={send} noValidate>
      <div className="it-who">
        <Face person={person} size="md" />
        <div>
          <h3 className="tb-form__t" tabIndex={-1}>
            {trade ? s.title.counter(name) : s.title.offer(name)}
          </h3>
          <p>{dots([person.breed, seen && tradeStrings.seen[seen]])}</p>
        </div>
        <OptionsMenu
          prefix="tb"
          id={person.id}
          label={personStrings.menu.label(name)}
          options={[{ id: 'block', label: personStrings.menu.block(name), danger: true }]}
          onPick={(_, opener) => {
            menu.current = opener
            setBlocking(true)
          }}
        />
      </div>
      {blocking && (
        <Ask
          text={personStrings.block.ask(name)}
          yes={personStrings.block.yes}
          tone="danger"
          busy={busy}
          onBack={() => {
            setBlocking(false)
            menu.current?.focus()
          }}
          onYes={async () => {
            setBusy(true)
            const failed = await blockPerson(env, person)
            setBusy(false)
            if (!failed) return
            setBlocking(false)
            setError(failed)
          }}
        />
      )}
      <div className="it-two">
        {pick('gets')}
        {pick('gives')}
      </div>
      <div className="tb-field">
        <label htmlFor={`${id}-n`}>
          {s.note} <span className="it-opt">{s.optional}</span>
        </label>
        <textarea
          id={`${id}-n`}
          className="tb-input"
          rows={2}
          maxLength={OFFER_NOTE_MAX_CHARS}
          placeholder={s.notePlaceholder}
          value={draft.note}
          onChange={(event) => change({ note: event.target.value })}
        />
      </div>
      <div className="it-foot">
        <p aria-live="polite">
          <b>{s.total(gets, gives)}</b>
          {!error && <span>{why || s.days(name)}</span>}
        </p>
        {error && (
          <p className="tb-err" role="alert">
            {error}
          </p>
        )}
        <div className="tb-acts">
          {onCancel && (
            <button type="button" className="tb-btn" data-tone="ghost" onClick={onCancel}>
              {s.cancel}
            </button>
          )}
          <button
            type="submit"
            className="tb-btn"
            data-tone="primary"
            disabled={why !== ''}
            aria-disabled={busy}
          >
            {busy ? s.sending : trade ? s.send.counter : s.send.offer}
          </button>
        </div>
      </div>
    </form>
  )
}
