'use client'

import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'

import { ChecklistOverlay } from './ChecklistOverlay'
import { GuideOverlay } from './GuideOverlay'
import { SoulsOverlay } from './SoulsOverlay'

// «Encima del juego» (PREM-5, checklist-encima, DESIGN.md, Game overlay): la página ISR deja un
// hueco vacío y el botón de la cuenta baja este trozo solo con Premium, que pinta el botón dentro
// con un portal. Un solo trozo para la guía, la checklist, el Ocre y los Dofus: un segundo `import()` en
// AccountButton hacía más lenta la carga de su trozo en todas las páginas con sesión.

/** El de un Dofus sigue por dónde va su camino, y solo lo baja su guía. */
const DofusOverlay = lazy(() => import('./DofusOverlay'))

/** El lugar y el personaje de la cabecera, para el dibujo del botón: las imágenes que ya bajaron. */
function headerScene() {
  const source = (selector: string) => {
    const image = document.querySelector<HTMLImageElement>(selector)
    return image?.currentSrc || image?.getAttribute('src') || undefined
  }
  return { place: source('.zone-top img'), who: source('.qhead .giver img') }
}

/** En la guía completa: el hueco `[data-overlay-guide]` de QuestHeader. Lee la propia guía. */
export function OverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  const [scene] = useState(headerScene)
  return createPortal(
    <GuideOverlay slug={slot.dataset.overlayGuide ?? ''} title={title} scene={scene} />,
    slot,
  )
}

/** En una checklist: el hueco `[data-overlay-checklist]` de su franja del progreso. */
export function ChecklistOverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  return createPortal(<ChecklistOverlay title={title} />, slot)
}

/** En el Ocre: el hueco `[data-overlay-souls]` de su franja del progreso. */
export function SoulsOverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  return createPortal(<SoulsOverlay title={title} />, slot)
}

/** En la guía de un Dofus: el hueco `[data-overlay-dofus]` de su llegada y el de su barra. */
export function DofusOverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  const bar = document.querySelector<HTMLElement>('[data-overlay-bar]')
  return createPortal(
    <Suspense>
      <DofusOverlay title={title} bar={bar} />
    </Suspense>,
    slot,
  )
}
