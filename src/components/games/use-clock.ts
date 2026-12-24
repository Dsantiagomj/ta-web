import { useEffect, useEffectEvent, useRef, useState } from 'react'

const TICK_MS = 100

/**
 * El reloj de una ronda: los segundos que lleva mientras corre. Con la pestaña escondida el
 * navegador lo despierta menos, pero la cuenta sale de la hora y no de las veces.
 */
export function useClock(seconds: number, running: boolean, onEnd: () => void) {
  const [elapsed, setElapsed] = useState(0)
  const began = useRef<number | null>(null)
  const read = () =>
    began.current === null ? 0 : Math.min(seconds, (performance.now() - began.current) / 1000)

  const tick = useEffectEvent(() => {
    const gone = read()
    setElapsed(gone)
    if (gone >= seconds) onEnd()
    return gone < seconds
  })
  // El reloj del navegador.
  useEffect(() => {
    if (!running) return
    began.current ??= performance.now()
    const timer = setInterval(() => {
      if (!tick()) clearInterval(timer)
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [running])

  return { elapsed, read }
}

/** Lo que falta, como 1:05. */
export function clockText(seconds: number): string {
  const left = Math.ceil(seconds)
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}
