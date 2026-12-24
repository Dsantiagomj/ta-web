import { useEffect, useEffectEvent, useRef, useState } from 'react'

const TICK_MS = 100

/**
 * El reloj de una ronda: los segundos que lleva mientras corre. Con la pestaña escondida el
 * navegador lo despierta menos, pero la cuenta sale de la hora y no de las veces. `from` son los
 * segundos que ya llevaba al retomarla, y `grace`, los que espera a que empiece a correr: si tarda
 * más, los de más cuentan.
 */
export function useClock(
  seconds: number,
  running: boolean,
  onEnd: () => void,
  { from, grace }: { from: number; grace: number },
) {
  const [elapsed, setElapsed] = useState(from)
  const shown = useRef(0)
  const began = useRef<number | null>(null)
  const read = () =>
    began.current === null
      ? from
      : Math.min(seconds, from + (performance.now() - began.current) / 1000)

  const tick = useEffectEvent(() => {
    const gone = read()
    setElapsed(gone)
    if (gone >= seconds) onEnd()
    return gone < seconds
  })
  // Cuándo se enseñó la ronda, por el reloj del navegador.
  useEffect(() => {
    shown.current ||= performance.now()
  }, [])
  // El reloj del navegador.
  useEffect(() => {
    if (!running) return
    began.current ??= Math.min(performance.now(), shown.current + grace * 1000)
    const timer = setInterval(() => {
      if (!tick()) clearInterval(timer)
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [running, grace])

  return { elapsed, read }
}

/** Lo que falta, como 1:05. */
export function clockText(seconds: number): string {
  const left = Math.ceil(seconds)
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}
