'use client'

import { type CSSProperties, useEffect, useId, useRef, useState } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { Button } from '@/components/ui/Button'
import { showToast } from '@/components/ui/toast'
import type { MonsterAnswer } from '@/lib/games/protocol'
import { PIXEL_STEPS, pixelStep, ROUND_SECONDS } from '@/lib/games/rules'

import { answerMonster, monsterNames, MovedOn } from './api'
import { Hud } from './Hud'
import { Reload } from './MapRound'
import { playStrings as p } from './play-strings'
import { focus, graceOf, type RoundProps } from './round'
import { suggest } from './suggest'
import { useClock } from './use-clock'

const SECONDS = ROUND_SECONDS.monstruo

/** Una ronda de «Adivina el monstruo»: el dibujo que se aclara y el nombre que se escribe. */
export function MonsterRound(props: RoundProps) {
  const { mode, at, total, last, media, round, onScored, onNext, onMoved } = props
  const [strip, setStrip] = useState<HTMLImageElement | null>(null)
  const [lost, setLost] = useState(false)
  const [retries, setRetries] = useState(0)
  const [missed, setMissed] = useState<string[]>([])
  const [shake, setShake] = useState(false)
  const [failed, setFailed] = useState(false)
  const [answer, setAnswer] = useState<MonsterAnswer | null>(null)
  const [drawn, setDrawn] = useState(false)
  // Cada fallo devuelve una partida nueva, con el fallo apuntado.
  const token = useRef(props.token)
  const busy = useRef(false)
  const clock = useClock(SECONDS, !!strip && !answer, () => void send(null), {
    from: props.elapsed,
    grace: graceOf(mode),
  })

  /** El nombre elegido, o `null` si se acabó el tiempo. */
  async function send(name: string | null): Promise<void> {
    if (busy.current || answer) return
    busy.current = true
    setFailed(false)
    const elapsed = clock.read()
    let over = false
    try {
      const result = await answerMonster({ mode, token: token.current }, name, elapsed)
      if ('points' in result) {
        setAnswer(result)
        const { image, name: was } = result.answer
        onScored(result, {
          image: `${image}.webp`,
          title: was,
          detail: p.monsterRow(result.ok, elapsed, missed.length),
          points: result.points,
        })
        return
      }
      token.current = result.token
      setMissed([...missed, name!])
      setShake(true)
      over = clock.read() >= SECONDS
    } catch (error) {
      if (error instanceof MovedOn) onMoved()
      else if (name === null || clock.read() >= SECONDS) setFailed(true)
      else showToast(p.unsent)
    } finally {
      busy.current = false
    }
    // El tiempo se acabó mientras se comprobaba un nombre que no era.
    if (over) await send(null)
  }

  const src = `${media}/${round.image}.png${retries > 0 ? `?${retries}` : ''}`
  // La imagen, que no va en la página: el canvas recorta de ella el paso que toca.
  useEffect(() => {
    const image = new Image()
    image.onload = () => setStrip(image)
    image.onerror = () => setLost(true)
    image.src = src
    return () => {
      image.onload = image.onerror = null
    }
  }, [src])

  const canvas = useRef<HTMLCanvasElement>(null)
  const step = pixelStep(clock.elapsed)
  // El canvas.
  useEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (!pen || !strip) return
    const size = PIXEL_STEPS[step]!
    const left = PIXEL_STEPS.slice(0, step).reduce<number>((sum, one) => sum + one, 0)
    pen.canvas.width = pen.canvas.height = size
    pen.drawImage(strip, left, 0, size, size, 0, 0, size, size)
  }, [strip, step])

  return (
    <>
      <Hud game="monstruo" at={at} elapsed={clock.elapsed} total={total} />
      <div className="jg-px">
        <div className="jg-stage" data-drawn={drawn || undefined}>
          <canvas ref={canvas} role="img" aria-label={answer ? answer.answer.name : p.monster} />
          {answer && (
            <StaticImg
              src={`${media}/${answer.answer.image}.webp`}
              width={128}
              height={128}
              onLoad={() => setDrawn(true)}
            />
          )}
          {lost && (
            <Reload
              onClick={() => {
                setLost(false)
                setRetries(retries + 1)
              }}
            />
          )}
          {!answer && (
            <span
              className="jg-time"
              style={{ '--left': 1 - clock.elapsed / SECONDS } as CSSProperties}
            />
          )}
        </div>
        <div>
          {answer ? (
            <div className="jg-act jg-in">
              <p role="status">
                <strong>{p.monsterScore(answer.answer.name, answer.points)}</strong>
                {p.monsterWas(answer.ok, answer.answer.boss, answer.answer.subArea)}
              </p>
              <Button ref={focus} onClick={onNext}>
                {last ? p.result : p.next}
              </Button>
            </div>
          ) : failed ? (
            <div className="jg-act" role="alert">
              <p>{p.unsent}</p>
              <Button onClick={() => void send(null)}>{p.retry}</Button>
            </div>
          ) : (
            <>
              <Ask
                missed={missed}
                shake={shake}
                onShaken={() => setShake(false)}
                focused={at > 0}
                onName={(name) => void send(name)}
              />
              <p className="jg-missed" role="status">
                {missed.length > 0 && p.missed(missed)}
              </p>
            </>
          )}
        </div>
      </div>
    </>
  )
}

/** El campo del nombre, con los que casan debajo: se elige con el ratón, el dedo o las flechas. */
function Ask(props: {
  missed: string[]
  shake: boolean
  onShaken: () => void
  /** Desde la segunda ronda, el foco va al campo también en el móvil: el teclado ya estaba. */
  focused: boolean
  onName: (name: string) => void
}) {
  const { missed, shake, onShaken, focused, onName } = props
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [names, setNames] = useState<string[]>()
  const [typed, setTyped] = useState('')
  const [chosen, setChosen] = useState(0)

  // Los nombres, que se piden aparte. Si no llegan, vale lo que se escriba.
  useEffect(() => void monsterNames().then(setNames, () => setNames([])), [])
  // El foco: en el móvil, en la primera ronda, abriría el teclado encima del monstruo.
  useEffect(() => {
    if (focused || matchMedia('(pointer: fine)').matches) focus(input.current)
  }, [focused])

  const options = names ? suggest(names, typed, missed) : []
  const send = (name: string | undefined) => {
    if (!name) return
    setTyped('')
    setChosen(0)
    onName(name)
  }
  return (
    <div className="jg-ask" data-no={shake || undefined} onAnimationEnd={onShaken}>
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-expanded={options.length > 0}
        aria-controls={`${id}-names`}
        aria-autocomplete="list"
        aria-activedescendant={options.length > 0 ? `${id}-${chosen}` : undefined}
        aria-label={p.ask}
        placeholder={p.placeholder}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="send"
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value)
          setChosen(0)
        }}
        onKeyDown={(event) => {
          const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
          if (by && options.length > 0) {
            event.preventDefault()
            setChosen((chosen + by + options.length) % options.length)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            send(options[chosen] ?? (names?.length === 0 ? typed.trim() : undefined))
          } else if (event.key === 'Escape') {
            setTyped('')
          }
        }}
      />
      <ul id={`${id}-names`} role="listbox" aria-label={p.names} hidden={options.length === 0}>
        {options.map((name, index) => (
          <li
            key={name}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === chosen}
            // El foco se queda en el campo: en el móvil, el teclado no se cierra.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              send(name)
              focus(input.current)
            }}
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  )
}
