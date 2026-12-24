import type { TradeEnv } from './env'
import { leftText, namesOf, openWith } from './logic'
import { tradeDetailStrings as s } from './trade-strings'
import { changesText, closedText, previousOf } from './trade-logic'
import type { SoulChange, TradeDetail } from './types'

// En qué va un cambio y lo que se puede hacer con él (DESIGN.md, Soul trades).

/** Lo que se le pide al servidor. */
export type Action = 'accept' | 'reject' | 'withdraw' | 'cancel' | 'confirm' | 'undo' | 'not_done'
/** Lo que se pregunta antes: deshacer no, que ya es la vuelta atrás. */
export type Asked = Exclude<Action, 'undo'>

export type Deeds = {
  ask: (what: Asked) => void
  undo: () => void
  counter: () => void
  copy: () => void
  again: () => void
}

type Button = [label: string, run: () => void, tone?: 'primary' | 'ghost']
type Box = { title: string; text: string; tone?: 'me' | 'done'; buttons: Button[] }

/** Lo que dice la caja de arriba y sus botones, lo principal primero. */
export function boxOf(trade: TradeDetail, env: TradeEnv, now: number, deeds: Deeds): Box {
  const { ask, undo, counter, copy, again } = deeds
  const { souls, mine, character } = env
  const { state, turn, confirmed, missing, person, server } = trade
  const { name } = person
  const left = leftText(trade.expiresAt, now)
  const broken = missing.gives.length + missing.gets.length > 0
  const named = (ids: number[]) =>
    namesOf(
      ids.map((monsterId) => ({ monsterId, quantity: 1 })),
      souls,
    )
  const reject: Button = [s.buttons.reject, () => ask('reject'), 'ghost']

  if (state === 'open' && turn === 'me') {
    if (broken) {
      return {
        title: s.state.broken,
        text: [
          missing.gets.length > 0 && s.state.theyMiss(name, named(missing.gets)),
          missing.gives.length > 0 && s.state.youMiss(named(missing.gives)),
          s.state.fix,
        ]
          .filter(Boolean)
          .join(' '),
        tone: 'me',
        buttons: [[s.buttons.counter, counter, 'primary'], reject],
      }
    }
    const before = previousOf(trade)
    const what = before && changesText(before, trade, souls)
    return {
      title: s.state.due,
      text: [what && s.state.changed(name, what), s.state.time(left)].filter(Boolean).join(' '),
      tone: 'me',
      buttons: [
        [s.buttons.accept, () => ask('accept'), 'primary'],
        [s.buttons.counter, counter],
        reject,
      ],
    }
  }
  if (state === 'open') {
    return {
      title: s.state.waiting(name),
      text: broken ? s.state.waitingBroken(name) : s.state.waitingText(left),
      buttons: [[s.buttons.withdraw, () => ask('withdraw')]],
    }
  }
  if (state === 'accepted' && confirmed.me) {
    return {
      title: s.state.confirmed(name),
      text: s.state.confirmedText(left),
      buttons: [[s.buttons.undo, undo]],
    }
  }
  if (state === 'accepted') {
    return {
      title: confirmed.them ? s.state.theySay(name) : s.state.accepted,
      text: s.state.acceptedText(server, left),
      tone: 'me',
      buttons: [
        [s.buttons.confirm, () => ask('confirm'), 'primary'],
        [s.buttons.copy(name), copy],
        confirmed.them
          ? [s.buttons.notDone, () => ask('not_done'), 'ghost']
          : [s.buttons.cancel, () => ask('cancel'), 'ghost'],
      ],
    }
  }

  const trades = mine && mine !== 'error' ? mine.trades : []
  const free = trade.me.id === character.id && server === character.server
  const buttons: Button[] = []
  if (trade.canUndo) {
    buttons.push([s.buttons.undoList, undo, state === 'disputed' ? 'primary' : undefined])
  }
  if (free && !openWith(trades, character.id, person.id)) buttons.push([s.buttons.again, again])
  return { ...closedText(trade)!, buttons }
}

type StateBoxProps = Deeds & { trade: TradeDetail; env: TradeEnv; now: number; busy: boolean }

export function StateBox({ trade, env, now, busy, ...deeds }: StateBoxProps) {
  const { title, text, tone, buttons } = boxOf(trade, env, now, deeds)
  return (
    <div className="it-state" data-tone={tone}>
      <p>
        <b>{title}</b>
        <span>{text}</span>
      </p>
      {buttons.length > 0 && (
        <div className="tb-acts">
          {buttons.map(([label, run, tone]) => (
            <button
              key={label}
              type="button"
              className="tb-btn"
              data-tone={tone}
              aria-disabled={busy}
              onClick={() => !busy && run()}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Lo que se pregunta antes de cada cosa. */
export function askOf(what: Asked, trade: TradeDetail, env: TradeEnv): [text: string, yes: string] {
  const { name } = trade.person
  if (what === 'accept') {
    const [gets, gives] = [namesOf(trade.gets, env.souls), namesOf(trade.gives, env.souls)]
    return [
      env.premium ? s.ask.accept(name, gets, gives) : s.ask.acceptFree(gets, gives),
      s.ask.acceptYes,
    ]
  }
  if (what === 'confirm') {
    return [trade.changes.length > 0 ? s.ask.confirm : s.ask.confirmSame, s.ask.confirmYes]
  }
  return [s.ask[what](name), s.ask[`${what}Yes`]]
}

const effectText = ({ before, after }: SoulChange): string =>
  after === 0
    ? s.effects.missing
    : before === 0 && after === 1
      ? s.effects.marked
      : s.effects.counts(before, after)

/** Cómo queda la lista del Ocre al confirmar, y hasta cuándo se puede deshacer. */
export const Effects = ({ trade, env }: { trade: TradeDetail; env: TradeEnv }) => (
  <>
    {trade.changes.length > 0 && (
      <ul className="it-eff" role="list">
        {trade.changes.map((change) => (
          <li key={change.monsterId}>
            <span>{env.souls.get(change.monsterId).name}</span>
            <b>{effectText(change)}</b>
          </li>
        ))}
      </ul>
    )}
    {!env.premium && <p className="tb-quiet">{s.effects.free}</p>}
    <p className="tb-quiet">{s.effects.final}</p>
  </>
)
