'use client'

import { useRef, useState } from 'react'
import { preload } from 'react-dom'

import { StaticImg } from '@/components/site/StaticImg'
import { Button, ButtonLink } from '@/components/ui/Button'
import { copyText } from '@/components/ui/copy-text'
import { GAMES_PATH } from '@/lib/games/path'
import type { GameStart, Round } from '@/lib/games/protocol'
import { ROUNDS, type Game, type Mode } from '@/lib/games/rules'
import { ENTRAR, withNext } from '@/components/members/entrar/links'
import { showToast } from '@/components/ui/toast'

import { startGame, type Started } from './api'
import { bestOf, noteGame } from './best'
import { playHref } from './Choices'
import { JoinLadder } from './JoinLadder'
import { CAPTURE_SIZES, captureSet, MapRound } from './MapRound'
import { MonsterRound } from './MonsterRound'
import { playStrings as p } from './play-strings'
import { focus, type Row } from './round'
import { gameStrings as s, monthText, points } from './strings'
import { loadLadder, useLadder } from './use-ladder'

// GameEntry la recibe de aquí: así lo que habla con /api/juegos baja con la partida, no con la página.
export { startGame }

type Props = {
  game: Game
  mode: Mode
  media: string
  onPlay: (mode: Mode) => void
}

const other = (game: Game): Game => (game === 'mapa' ? 'monstruo' : 'mapa')

/** El día de los juegos, como se dice: 24 de diciembre. */
const dayText = (day: string) =>
  new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  )

/** Una partida entera: sus rondas y el resultado, o por qué el reto no se puede jugar. */
export function GamePlay({ started, ...props }: Props & { started: Started }) {
  if (started.kind === 'ok') return <Rounds {...props} first={started} />
  return <NoDaily {...props} why={started.kind} />
}

function Rounds({ first, ...props }: Props & { first: GameStart }) {
  const { game, mode, media, onPlay } = props
  const [turn, setTurn] = useState(first)
  const [next, setNext] = useState<{ token: string; round?: Round } | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(first.total)
  const [ended, setEnded] = useState(false)
  // La de antes de esta partida: al terminar, la mejor ya puede ser esta.
  const [best] = useState(() => bestOf(game))
  const asking = useRef(false)

  /** La ronda siguiente. La del reto se pide ahora, que es cuando empieza su reloj. */
  async function go() {
    if (!next) return setEnded(true)
    const { token, round } = next
    if (round) {
      setTurn({ ...turn, at: turn.at + 1, total, token, round, elapsed: 0 })
    } else {
      if (asking.current) return
      asking.current = true
      try {
        const started = await startGame(game, mode, token)
        if (started.kind !== 'ok') return onPlay(mode)
        setTurn(started)
        setTotal(started.total)
      } catch {
        return showToast(p.noNext)
      } finally {
        asking.current = false
      }
    }
    setNext(null)
  }

  if (ended) return <End {...props} day={turn.day} best={best} total={total} rows={rows} />
  const Round = game === 'mapa' ? MapRound : MonsterRound
  return (
    <div data-play={game}>
      <Round
        key={turn.at}
        {...turn}
        mode={mode}
        media={media}
        total={total}
        last={turn.at === ROUNDS - 1}
        onScored={(answer, row) => {
          setTotal(answer.total)
          setRows([...rows, row])
          if (!answer.token) {
            noteGame(game, answer.total)
            if (mode === 'reto') void loadLadder()
            return
          }
          setNext({ token: answer.token, round: answer.round })
          if (!answer.round) return
          // La siguiente baja mientras se lee el resultado.
          const src = `${media}/${answer.round.image}`
          if (game === 'monstruo') preload(`${src}.png`, { as: 'image' })
          else {
            preload(`${src}-1200.avif`, {
              as: 'image',
              type: 'image/avif',
              imageSrcSet: captureSet(src, 'avif'),
              imageSizes: CAPTURE_SIZES,
            })
          }
        }}
        onNext={() => void go()}
        onMoved={() => onPlay(mode)}
      />
    </div>
  )
}

type EndProps = Props & { day: string; best: number | null; total: number; rows: Row[] }

function End({ game, mode, media, onPlay, day, best, total, rows }: EndProps) {
  const daily = mode === 'reto' ? dayText(day) : null
  return (
    <div className="jg-end jg-in">
      <h1 ref={focus} tabIndex={-1}>
        {daily ? p.dailyEnd(daily) : p.freeEnd}
      </h1>
      <p className="jg-sum">
        <b>{points(total)}</b>
        <span>
          {p.outOf}
          {best !== null && (total > best ? p.best : p.bestWas(best))}
        </span>
      </p>
      {daily && <Standing game={game} />}
      <ol className="jg-rows" role="list">
        {rows.map((row, at) => (
          <li key={at}>
            <StaticImg
              src={`${media}/${row.image}`}
              width={96}
              height={56}
              data-kind={game}
              loading="lazy"
            />
            <span>
              <strong>{row.title}</strong>
              <small>{row.detail}</small>
            </span>
            <em>{points(row.points)}</em>
          </li>
        ))}
      </ol>
      <div className="jg-go__row">
        <Button
          onClick={() => {
            const scores = rows.map((row) => row.points)
            const text = p.share(game, daily, total, scores)
            void copyText(text, { copied: p.copied, failed: p.notCopied })
          }}
        >
          {p.copy}
        </Button>
        <Button variant="secondary" onClick={() => onPlay('libre')}>
          {daily ? s.free : p.again}
        </Button>
        <ButtonLink variant="ghost" href={`${GAMES_PATH}/${other(game)}`}>
          {s.name[other(game)]}
        </ButtonLink>
      </div>
      {daily && (
        <p className="jg-note">
          {rows.length < ROUNDS && p.resumed}
          {p.tomorrow}
        </p>
      )}
    </div>
  )
}

/** El puesto en el que deja el reto recién jugado, o lo que falta para tener uno. */
function Standing({ game }: { game: Game }) {
  const { at, ladder } = useLadder()
  const mine = ladder?.games[game].find((row) => row.mine)
  return (
    <div className="jg-standing">
      {at === 'ready' && ladder?.me && (
        <div className="jg-in">
          <JoinLadder me={ladder.me} />
          {mine && (
            <p className="jg-note">
              {p.standing.before}
              <b>{s.ranking.place(mine.place)}</b>
              {p.standing.after(monthText(ladder.month))}{' '}
              <a href={`${GAMES_PATH}#clasificacion`}>{p.standing.link}</a>
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** El reto de hoy ya se jugó, o pide entrar; las partidas libres siguen. */
function NoDaily({ game, why, onPlay }: Props & { why: 'played' | 'signin' }) {
  const next = playHref(game, 'reto')
  return (
    <>
      <a className="jg-back" href={GAMES_PATH}>
        {s.all}
      </a>
      <h1>{s.name[game]}</h1>
      <section className="jg-played jg-in">
        <h2 ref={focus} tabIndex={-1}>
          {p.noDaily[why].title}
        </h2>
        <p>{p.noDaily[why].text}</p>
        {why === 'signin' ? (
          <div className="jg-go__row">
            <ButtonLink href={withNext(ENTRAR.signUp, next)}>{p.signUp}</ButtonLink>
            <ButtonLink variant="secondary" href={withNext(ENTRAR.signIn, next)}>
              {p.signIn}
            </ButtonLink>
            <Button variant="ghost" onClick={() => onPlay('libre')}>
              {s.free}
            </Button>
          </div>
        ) : (
          <div className="jg-go__row">
            <Button onClick={() => onPlay('libre')}>{s.free}</Button>
            <ButtonLink variant="ghost" href={`${GAMES_PATH}/${other(game)}`}>
              {s.name[other(game)]}
            </ButtonLink>
          </div>
        )}
      </section>
    </>
  )
}
