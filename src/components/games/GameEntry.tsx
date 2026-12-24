'use client'

import { type ReactNode, useEffect, useEffectEvent, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { MODES, type Game, type Mode } from '@/lib/games/rules'

import { startGame, type Started } from './api'
import { Choices } from './Choices'
import type { GamePlay } from './GamePlay'
import { gameStrings as s } from './strings'
import { recordChanged } from './use-record'

type State =
  | { at: 'intro' }
  | { at: 'loading' }
  | { at: 'failed'; mode: Mode }
  | { at: 'play'; mode: Mode; turn: number; started: Started; Play: typeof GamePlay }

let turns = 0

/**
 * La página de un juego: su presentación (`children`, del servidor) y, al elegir, la partida, que
 * solo baja entonces. Con `?modo=` (los enlaces de /juegos) empieza sola y la dirección se queda
 * sin él: recargar no gasta otra partida.
 */
export function GameEntry({
  game,
  media,
  gift,
  art,
  children,
}: {
  game: Game
  /** De dónde salen las imágenes: el dominio de los archivos. */
  media: string
  /** Si una cuenta nueva trae Premium de regalo. */
  gift: boolean
  /** El dibujo de la presentación. */
  art: ReactNode
  children: ReactNode
}) {
  const [state, setState] = useState<State>({ at: 'intro' })

  async function play(mode: Mode) {
    setState({ at: 'loading' })
    try {
      // Antes el juego y luego la partida: si el juego no baja, no se gasta ninguna.
      const { GamePlay: Play } = await import('./GamePlay')
      const started = await startGame(game, mode)
      recordChanged()
      setState({ at: 'play', mode, turn: (turns += 1), started, Play })
      window.scrollTo(0, 0)
    } catch {
      setState({ at: 'failed', mode })
    }
  }

  const arrive = useEffectEvent(() => {
    const url = new URL(window.location.href)
    const mode = MODES.find((one) => one === url.searchParams.get('modo'))
    if (!mode) return
    url.searchParams.delete('modo')
    window.history.replaceState(window.history.state, '', url)
    void play(mode)
  })
  // La dirección del navegador: con la que se llegó.
  useEffect(() => void Promise.resolve().then(arrive), [])

  if (state.at === 'play') {
    const { Play, turn, started, mode } = state
    return (
      <Play
        key={turn}
        game={game}
        mode={mode}
        media={media}
        gift={gift}
        started={started}
        onPlay={(next) => void play(next)}
      />
    )
  }
  return (
    <div className="jg-intro">
      <div>
        {children}
        <div className="jg-solo">
          {state.at === 'intro' && <Choices game={game} onPlay={(mode) => void play(mode)} />}
          {state.at === 'loading' && (
            <p className="jg-wait" role="status">
              {s.loading}
            </p>
          )}
          {state.at === 'failed' && (
            <div className="jg-go jg-in" role="alert">
              <p className="jg-note">{s.failed}</p>
              <div className="jg-go__row">
                <Button onClick={() => void play(state.mode)}>{s.retry}</Button>
              </div>
            </div>
          )}
        </div>
      </div>
      {art}
    </div>
  )
}
