'use client'

import { ButtonLink } from '@/components/ui/Button'
import { GAMES_PATH } from '@/lib/games/path'
import { type Game, type Mode, ROUNDS } from '@/lib/games/rules'

import { gameStrings as s, points } from './strings'
import { useLadder } from './use-ladder'

/** La dirección que empieza una partida. */
export const playHref = (game: Game, mode: Mode) => `${GAMES_PATH}/${game}?modo=${mode}`

/**
 * El reto de hoy, o sus puntos si ya se jugó (con las cuentas apagadas no hay reto), y la partida libre de un juego. En la página del juego,
 * `onPlay` la empieza ahí mismo; desde la entrada, el enlace lleva a ella.
 */
export function Choices({ game, onPlay }: { game: Game; onPlay?: (mode: Mode) => void }) {
  const { at, ladder } = useLadder()
  const today = ladder?.me?.today[game] ?? null
  const played = today?.round === ROUNDS
  const daily = !played && at !== 'off'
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
        {daily && choice('reto', 'primary', today ? s.dailyOn : s.daily)}
        {choice('libre', daily ? 'secondary' : 'primary', s.free)}
      </div>
      {played && (
        <p className="jg-note">
          {s.dailyDone.before}
          <b>{points(today.points)}</b>
          {s.dailyDone.after}
        </p>
      )}
    </div>
  )
}
