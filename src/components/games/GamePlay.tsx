'use client'

import { useState } from 'react'
import { preload } from 'react-dom'

import { ENTRAR } from '@/components/members/entrar/links'
import { StaticImg } from '@/components/site/StaticImg'
import { Button, ButtonLink } from '@/components/ui/Button'
import { copyText } from '@/components/ui/copy-text'
import { GAMES_PATH } from '@/lib/games/path'
import type { GameStart } from '@/lib/games/protocol'
import { FREE_GAMES, ROUNDS, type Game, type Mode } from '@/lib/games/rules'

import type { Started } from './api'
import { Left } from './Choices'
import { CAPTURE_SIZES, captureSet, MapRound } from './MapRound'
import { MonsterRound } from './MonsterRound'
import { playStrings as p } from './play-strings'
import { focus, type Row } from './round'
import { gameStrings as s, points } from './strings'
import { recordChanged, useRecord } from './use-record'
import { useViewer } from './use-viewer'

type Props = {
  game: Game
  mode: Mode
  media: string
  gift: boolean
  onPlay: (mode: Mode) => void
}

const PREMIUM_HREF = '/premium'
const other = (game: Game): Game => (game === 'mapa' ? 'monstruo' : 'mapa')

/** El día de los juegos, como se dice: 24 de diciembre. */
const dayText = (day: string) =>
  new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  )

/** Una partida entera: sus rondas y el resultado, o por qué no se puede jugar. */
export function GamePlay({ started, ...props }: Props & { started: Started }) {
  return started.kind === 'ok' ? (
    <Rounds {...props} first={started} />
  ) : (
    <Closed {...props} why={started.kind} />
  )
}

function Rounds({ first, ...props }: Props & { first: GameStart }) {
  const { game, media } = props
  const [turn, setTurn] = useState({ at: 0, token: first.token, round: first.round })
  const [next, setNext] = useState<GameStart | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [ended, setEnded] = useState(false)
  const record = useRecord()
  // Los de antes de esta partida: al terminar, la mejor ya puede ser esta.
  const [before] = useState({ day: record.day, best: record.best[game] })

  if (ended) return <End {...props} {...before} total={total} rows={rows} />
  const Round = game === 'mapa' ? MapRound : MonsterRound
  return (
    <div data-play={game}>
      <Round
        key={turn.at}
        {...turn}
        media={media}
        total={total}
        last={turn.at === ROUNDS - 1}
        onScored={(answer, row) => {
          setTotal(answer.total)
          setRows([...rows, row])
          if (!answer.token || !answer.round) return recordChanged()
          setNext({ token: answer.token, round: answer.round })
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
        onNext={() => {
          if (!next) return setEnded(true)
          setTurn({ at: turn.at + 1, ...next })
          setNext(null)
        }}
      />
    </div>
  )
}

type EndProps = Props & { day: string; best: number | null; total: number; rows: Row[] }

function End({ game, mode, media, onPlay, day, best, total, rows }: EndProps) {
  const record = useRecord()
  const viewer = useViewer()
  const left = Math.max(0, FREE_GAMES - record.used[game])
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
        {(viewer === 'premium' || left > 0) && (
          <Button variant="secondary" onClick={() => onPlay('libre')}>
            {daily ? s.free : p.again}
          </Button>
        )}
        <ButtonLink variant="ghost" href={`${GAMES_PATH}/${other(game)}`}>
          {s.name[other(game)]}
        </ButtonLink>
      </div>
      <p className="jg-note">
        {daily ? (
          p.tomorrow
        ) : viewer === 'premium' ? null : left > 0 ? (
          <Left left={left} />
        ) : (
          <>
            {s.none} <a href={PREMIUM_HREF}>{p.premium}</a>
          </>
        )}
      </p>
    </div>
  )
}

/** Sin partidas libres hoy, o con el reto ya jugado: cuándo hay más y qué se puede jugar ya. */
function Closed({ game, gift, onPlay, why }: Props & { why: 'limit' | 'played' }) {
  const record = useRecord()
  const viewer = useViewer()
  const daily = record.daily[game] === null
  const free = viewer === 'premium' || record.used[game] < FREE_GAMES
  const offer = why === 'limit' && viewer !== 'premium'
  const signUp = gift && viewer === 'out'
  return (
    <>
      <a className="jg-back" href={GAMES_PATH}>
        {s.all}
      </a>
      <h1>{s.name[game]}</h1>
      <section className="jg-limit jg-in">
        <h2 ref={focus} tabIndex={-1}>
          {why === 'limit' ? p.limit : p.played}
        </h2>
        <p>
          {why === 'limit' ? p.limitText : p.playedText}
          {why === 'limit' && daily && ` ${p.dailyLeft}`}
        </p>
        {offer && <p>{signUp ? p.gift : p.premium}</p>}
        <div className="jg-go__row">
          {offer && (
            <ButtonLink href={signUp ? ENTRAR.signUp : PREMIUM_HREF}>
              {signUp ? p.signUp : p.seePremium}
            </ButtonLink>
          )}
          {why === 'limit' && daily && (
            <Button variant="secondary" onClick={() => onPlay('reto')}>
              {s.daily}
            </Button>
          )}
          {why === 'played' && free && <Button onClick={() => onPlay('libre')}>{s.free}</Button>}
          <ButtonLink variant="ghost" href={`${GAMES_PATH}/${other(game)}`}>
            {s.name[other(game)]}
          </ButtonLink>
        </div>
      </section>
    </>
  )
}
