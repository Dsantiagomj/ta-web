import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'

import { whenNear } from './near'
import { onOpenDay } from './open-day'
import type { PlannerProps } from './Planner'
import type { Pressed } from './press-again'

/**
 * El calendario, la lista de ofrendas y la ventana de un día (Planner.tsx) llegan al verse el
 * calendario, al empezar a bajar la página, al pulsar en él o al abrir un día. Hasta entonces se ve
 * el mes que pintó el servidor, y su código no pesa al cargar. Lo que se pulse mientras llega lo
 * pulsa después Planner.tsx.
 */
export function MonthsSlot({ still, ...props }: PlannerProps & { still: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const pressedRef = useRef<Element>(null)
  const [Planner, setPlanner] = useState<ComponentType<PlannerProps & Pressed> | null>(null)

  // Escucha si se ve el calendario, el primer desplazamiento, los clics y si la dirección lleva un
  // día (el navegador). Si el archivo no llega, se queda lo del servidor y lo pide otra vez a la
  // siguiente.
  useEffect(() => {
    const slot = box.current!
    const load = async () => {
      const loaded = await import('./Planner').catch(() => null)
      if (!loaded) return
      stop()
      setPlanner(() => loaded.default)
    }
    const asked = () => location.hash && void load()
    const press = ({ target }: Event) => {
      pressedRef.current = target as Element
      void load()
    }
    slot.addEventListener('click', press)
    window.addEventListener('scroll', load, { passive: true, once: true })
    const forget = onOpenDay(asked)
    // Si solo asoma por abajo al cargar, espera: en muchas pantallas nadie ha llegado a él todavía.
    const unwatch = whenNear(slot, '0px 0px -25%', load)
    const stop = () => {
      slot.removeEventListener('click', press)
      window.removeEventListener('scroll', load)
      forget()
      unwatch()
    }
    asked()
    return stop
  }, [])

  return (
    <div className="ax-months" ref={box}>
      {Planner ? <Planner {...props} pressedRef={pressedRef} /> : still}
    </div>
  )
}
