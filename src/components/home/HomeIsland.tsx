'use client'

import { useEffect } from 'react'

import { start as startLineup } from './lineup/lineup-ui'
import { isStill } from './tabs-ui'

type Start = (section: HTMLElement) => () => void

/** Las checklists asoman bajo el hero y arrancan siempre: en un archivo aparte pesarían más. */
const startOf = async (key = ''): Promise<Start | undefined> =>
  key === 'lineup' ? startLineup : (await import('./sections-ui')).SECTIONS[key]

/**
 * La única isla de las secciones de la portada: cuando una (su marca data-home del HTML) se acerca
 * a la pantalla, la arranca sobre el HTML del servidor. Lo que mueve a las de abajo baja con la
 * primera, así que nada de eso pesa en la carga, y sin JavaScript cada sección se lee entera.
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
          startOf(section.dataset.home)
            .then((start) => {
              if (stopped || !start) return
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
    // El hipermago del hero respira dos veces cuando ya ha repartido el abanico: su archivo trae
    // contadas las vueltas y se para solo.
    const breath = setTimeout(() => {
      const mage = document.querySelector<HTMLImageElement>('.deal__mage')
      if (!mage || isStill()) return
      mage.src = (innerWidth < 800 ? mage.dataset.breathSmall : mage.dataset.breath)!
    }, 3000)
    return () => {
      clearTimeout(breath)
      stopped = true
      near.disconnect()
      for (const stop of stops) stop()
    }
  }, [])
  return null
}
