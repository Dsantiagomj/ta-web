'use client'

import { type ComponentType, useEffect, useRef, useState } from 'react'

/**
 * El hueco del Almanax en la barra y en el menú del móvil. Las páginas se guardan y hoy cambia
 * cada noche, así que los días llegan en su propio trozo la primera vez que se abre.
 */
export function AlmanaxSlot() {
  const box = useRef<HTMLDivElement>(null)
  const [Days, setDays] = useState<ComponentType>()

  // Escucha cuándo se ve el hueco: hasta entonces su escena está cerrada.
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      void import('./AlmanaxDays').then((loaded) => setDays(() => loaded.AlmanaxDays))
    })
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])

  return (
    <div className="sc-days" ref={box}>
      {Days && <Days />}
    </div>
  )
}
