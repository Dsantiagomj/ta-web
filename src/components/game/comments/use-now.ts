import { useEffect, useState } from 'react'

const CLOCK_MS = 30_000

/** La hora de ahora, al minuto: las edades y la ventana de 15 minutos se mueven solas. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  // Sincroniza con el reloj del sistema: un intervalo que avanza la hora cada minuto.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_MS)
    return () => clearInterval(timer)
  }, [])
  return now
}
