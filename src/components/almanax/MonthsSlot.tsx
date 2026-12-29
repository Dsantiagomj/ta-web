import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'

import type { MonthsProps } from './Months'
import { onOpenDay } from './open-day'
import type { Pressed } from './press-again'

/**
 * El calendario y la ventana de un día (Months.tsx) llegan al empezar a bajar la página, al pulsar
 * en el calendario o al abrir un día. Hasta entonces se ve el mes que pintó el servidor, y su
 * código no pesa al cargar. Con Premium llega enseguida, con la lista de ofrendas (Planner.tsx). Lo que se pulse mientras llega lo pulsa después Months.tsx.
 */
export function MonthsSlot({
  still,
  premium,
  ...props
}: MonthsProps & { still: ReactNode; premium: boolean | null }) {
  const box = useRef<HTMLDivElement>(null)
  const pressedRef = useRef<Element>(null)
  const [Months, setMonths] = useState<ComponentType<MonthsProps & Pressed> | null>(null)

  // Escucha el primer desplazamiento, los clics y si la dirección lleva un día (el navegador).
  // Si el archivo no llega, se queda lo del servidor y lo pide otra vez a la siguiente.
  useEffect(() => {
    const slot = box.current!
    const load = async () => {
      const loaded = await (premium ? import('./Planner') : import('./Months')).catch(() => null)
      if (!loaded) return
      stop()
      setMonths(() => loaded.default)
    }
    const asked = () => (premium || location.hash) && void load()
    const press = ({ target }: Event) => {
      pressedRef.current = target as Element
      void load()
    }
    slot.addEventListener('click', press)
    window.addEventListener('scroll', load, { passive: true, once: true })
    const forget = onOpenDay(asked)
    const stop = () => {
      slot.removeEventListener('click', press)
      window.removeEventListener('scroll', load)
      forget()
    }
    asked()
    return stop
  }, [premium])

  return (
    <div className="ax-months" ref={box}>
      {Months ? <Months {...props} pressedRef={pressedRef} /> : still}
    </div>
  )
}
