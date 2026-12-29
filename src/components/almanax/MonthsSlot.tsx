import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'

import type { MonthsProps } from './Months'
import { onOpenDay } from './open-day'

/**
 * El calendario y la ventana de un día (Months.tsx) llegan al empezar a bajar la página, al pulsar
 * en el calendario o al abrir un día. Hasta entonces se ve el mes que pintó el servidor, y su
 * código no pesa al cargar. Lo que se pulse mientras llega se pulsa después en el que responde.
 */
export function MonthsSlot({ still, ...props }: MonthsProps & { still: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const pressed = useRef<string>(null)
  const [Months, setMonths] = useState<ComponentType<MonthsProps> | null>(null)

  // Escucha el primer desplazamiento, los clics y si la dirección lleva un día (el navegador).
  // Si el archivo no llega, se queda lo del servidor y lo pide otra vez a la siguiente.
  useEffect(() => {
    const slot = box.current!
    const load = async () => {
      const loaded = await import('./Months').catch(() => null)
      if (!loaded) return
      stop()
      setMonths(() => loaded.default)
    }
    const asked = () => location.hash && void load()
    const press = ({ target }: Event) => {
      pressed.current = (target as Element).closest('button')?.getAttribute('aria-label') ?? null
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
  }, [])

  // Pulsa en el calendario que acaba de llegar (el DOM) lo que se pulsó en el del servidor.
  useEffect(() => {
    if (!Months || !pressed.current) return
    const same = [...box.current!.querySelectorAll('button')].find(
      (button) => button.getAttribute('aria-label') === pressed.current,
    )
    same?.focus()
    same?.click()
  }, [Months])

  return <div ref={box}>{Months ? <Months {...props} /> : still}</div>
}
