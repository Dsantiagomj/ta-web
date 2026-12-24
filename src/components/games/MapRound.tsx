'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { Button } from '@/components/ui/Button'
import type { MapAnswer } from '@/lib/games/protocol'
import { ROUND_SECONDS, type Cell } from '@/lib/games/rules'

import { answerMap, MovedOn } from './api'
import { Hud } from './Hud'
import { playStrings as p } from './play-strings'
import { focus, graceOf, type RoundProps } from './round'
import { useClock } from './use-clock'
import { WorldMap } from './world-map'

export const CAPTURE_SIZES = '(min-width: 44rem) 48vw, 100vw'
export const captureSet = (src: string, type: 'avif' | 'webp', retry = '') =>
  [800, 1200].map((width) => `${src}-${width}.${type}${retry} ${width}w`).join(', ')

const ZOOM = 1.6

/** Una ronda de «Adivina el mapa»: la captura y el mapamundi donde poner la marca. */
export function MapRound(props: RoundProps) {
  const { mode, at, total, last, media, token, round, onScored, onNext, onMoved } = props
  const [pin, setPin] = useState<Cell | null>(null)
  const [capture, setCapture] = useState<'loading' | 'shown' | 'failed'>('loading')
  const [retries, setRetries] = useState(0)
  const [sending, setSending] = useState<'no' | 'yes' | 'failed'>('no')
  const [answer, setAnswer] = useState<MapAnswer | null>(null)
  const clock = useClock(
    ROUND_SECONDS.mapa,
    capture === 'shown' && sending === 'no',
    () => void send(),
    { from: props.elapsed, grace: graceOf(mode) },
  )

  async function send() {
    if (sending === 'yes' || answer) return
    setSending('yes')
    try {
      const result = await answerMap({ mode, token }, pin, clock.read())
      setAnswer(result)
      const { distance, points } = result
      const { subArea } = result.answer
      onScored(result, {
        image: `${round.image}-800.webp`,
        title: subArea,
        detail: p.mapRow(distance, result.answer),
        points,
      })
    } catch (error) {
      if (error instanceof MovedOn) onMoved()
      else setSending('failed')
    }
  }

  const box = useRef<HTMLDivElement>(null)
  const map = useRef<WorldMap>(null)
  const put = useEffectEvent((cell: Cell) => {
    if (sending === 'no') setPin(cell)
  })
  const confirm = useEffectEvent(() => void send())
  // El mapamundi, que se pinta en un canvas fuera de React (world-map.ts).
  useEffect(() => {
    const made = new WorldMap(box.current!, media, { pin: put, confirm })
    map.current = made
    return () => made.destroy()
  }, [media])
  // Lo que se ve en el canvas: la marca y, al contestar, el sitio.
  useEffect(() => map.current?.show({ pin, real: answer?.answer ?? null }), [pin, answer])
  // El foco: desde la segunda ronda, el botón que lo tenía ya no está.
  useEffect(() => {
    if (at > 0) focus(box.current)
  }, [at])

  const src = `${media}/${round.image}`
  const again = retries > 0 ? `?${retries}` : ''
  return (
    <>
      <Hud game="mapa" at={at} elapsed={clock.elapsed} total={total} />
      <div className="jg-geo">
        <figure className="jg-shot" data-state={capture}>
          <picture key={retries}>
            <source
              type="image/avif"
              srcSet={captureSet(src, 'avif', again)}
              sizes={CAPTURE_SIZES}
            />
            <StaticImg
              src={`${src}-1200.webp${again}`}
              srcSet={captureSet(src, 'webp', again)}
              sizes={CAPTURE_SIZES}
              width={1200}
              height={572}
              alt={p.shot}
              onLoad={() => setCapture('shown')}
              onError={() => setCapture('failed')}
            />
          </picture>
          {capture === 'failed' && (
            <Reload
              onClick={() => {
                setCapture('loading')
                setRetries(retries + 1)
              }}
            />
          )}
        </figure>
        <div
          ref={box}
          className="jg-world"
          data-done={answer ? '' : undefined}
          tabIndex={0}
          role="application"
          aria-label={p.world}
        >
          <canvas data-canvas aria-hidden="true" />
          <span className="jg-pin" data-pin hidden aria-hidden="true">
            <i />
            <b />
          </span>
          <span className="jg-pin jg-pin--real" data-real hidden aria-hidden="true">
            <i />
            <b />
          </span>
          <span className="jg-tip" data-tip hidden aria-hidden="true">
            <b />
          </span>
          <div className="jg-zoom">
            <button type="button" aria-label={p.zoomIn} onClick={() => map.current?.zoomBy(ZOOM)}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 3v10M3 8h10" />
              </svg>
            </button>
            <button
              type="button"
              aria-label={p.zoomOut}
              onClick={() => map.current?.zoomBy(1 / ZOOM)}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 8h10" />
              </svg>
            </button>
          </div>
        </div>
        {answer ? (
          <div className="jg-act">
            <p className="jg-in" role="status">
              <strong>{p.mapScore(answer.distance, answer.points)}</strong>
              {p.mapWas(answer.answer.subArea, answer.answer.area)}
            </p>
            <Button ref={focus} onClick={onNext}>
              {last ? p.result : p.next}
            </Button>
          </div>
        ) : (
          <div className="jg-act">
            <p role="status">{sending === 'failed' ? p.unsent : pin ? p.pinAt(pin) : p.pinHere}</p>
            <Button
              disabled={sending === 'yes' || (!pin && sending === 'no')}
              onClick={() => void send()}
            >
              {sending === 'failed' ? p.retry : p.send}
            </Button>
          </div>
        )}
      </div>
    </>
  )
}

/** Cuando la imagen no llega: se puede pedir otra vez. En el reto, el servidor sigue contando. */
export function Reload({ onClick }: { onClick: () => void }) {
  return (
    <div className="jg-lost" role="alert">
      <p>{p.noImage}</p>
      <Button variant="secondary" onClick={onClick}>
        {p.reload}
      </Button>
    </div>
  )
}
