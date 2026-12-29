'use client'

import { useEffect } from 'react'

import { start as startLineup } from './lineup/lineup-ui'

/**
 * Cada sección con vida, por su marca data-home del HTML, y el trozo que la mueve. Las checklists
 * asoman bajo el hero y arrancan siempre: en un archivo aparte pesarían más.
 */
const SECTIONS: Record<string, () => Promise<{ start: (section: HTMLElement) => () => void }>> = {
  lineup: async () => ({ start: startLineup }),
  tools: () => import('./tools/tools-ui'),
  perks: () => import('./perks/perks-ui'),
  world: () => import('./world/world-ui'),
  tour: () => import('./tour/tour-ui'),
  signup: () => import('./signup/signup-ui'),
}

/**
 * La única isla de las secciones de la portada: cuando una se acerca a la pantalla, baja su trozo y
 * lo arranca sobre el HTML del servidor. Así nada de esto pesa en la carga, y sin JavaScript
 * cada sección se lee entera.
 */
export function HomeIsland() {
  // El DOM que pinta el servidor y la posición de cada sección en la ventana.
  useEffect(() => {
    const stops: (() => void)[] = []
    let stopped = false
    const near = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue
          near.unobserve(target)
          const section = target as HTMLElement
          SECTIONS[section.dataset.home ?? '']?.()
            .then(({ start }) => {
              if (stopped) return
              stops.push(start(section))
              // Ya responde: lo esperan las pruebas antes de tocarla.
              section.dataset.started = ''
            })
            .catch((error: unknown) => console.error(error))
        }
      },
      { rootMargin: '600px 0px' },
    )
    for (const section of document.querySelectorAll('[data-home]')) near.observe(section)
    return () => {
      stopped = true
      near.disconnect()
      for (const stop of stops) stop()
    }
  }, [])
  return null
}
