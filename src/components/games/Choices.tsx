'use client'

import { ButtonLink } from '@/components/ui/Button'
import { GAMES_PATH } from '@/lib/games/path'
import { FREE_GAMES, type Game, type Mode } from '@/lib/games/rules'

import { gameStrings as s, points } from './strings'
import { useRecord } from './use-record'
import { useViewer } from './use-viewer'

/** La dirección que empieza una partida. */
export const playHref = (game: Game, mode: Mode) => `${GAMES_PATH}/${game}?modo=${mode}`

/**
 * El reto de hoy y la partida libre de un juego, con lo que queda hoy. En la página del juego,
 * `onPlay` la empieza ahí mismo; desde la entrada, el enlace lleva a ella.
 */
export function Choices({ game, onPlay }: { game: Game; onPlay?: (mode: Mode) => void }) {
  const record = useRecord()
  const viewer = useViewer()
  const daily = record.daily[game]
  const left = Math.max(0, FREE_GAMES - record.used[game])
  const choice = (mode: Mode, variant: 'primary' | 'secondary', label: string) => (
    <ButtonLink
      href={playHref(game, mode)}
      variant={variant}
      onClick={(event) => {
        if (!onPlay || event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        onPlay(mode)
      }}
    >
      {label}
    </ButtonLink>
  )
  return (
    <div className="jg-go">
      <div className="jg-go__row">
        {daily === null && choice('reto', 'primary', s.daily)}
        {choice('libre', daily === null ? 'secondary' : 'primary', s.free)}
      </div>
      <p className="jg-note">
        {daily !== null && (
          <>
            {s.dailyDone.before}
            <b>{points(daily)}</b>
            {s.dailyDone.after}
          </>
        )}
        {viewer === 'premium' ? s.unlimited : left > 0 ? <Left left={left} /> : s.none}
      </p>
    </div>
  )
}

export function Left({ left }: { left: number }) {
  const text = s.left(left)
  return (
    <>
      {text.before}
      <b>{left}</b>
      {text.after}
    </>
  )
}
