'use client'

import { createPortal } from 'react-dom'

import { ChecklistOverlay } from './ChecklistOverlay'
import { GuideOverlay } from './GuideOverlay'
import { SoulsOverlay } from './SoulsOverlay'

// «Encima del juego» (PREM-5, checklist-encima, DESIGN.md, Game overlay): la página ISR deja un
// hueco vacío y el botón de la cuenta baja este trozo solo con Premium, que pinta el botón dentro
// con un portal. Un solo trozo para la guía, la checklist y el Ocre: un segundo `import()` en
// AccountButton hacía más lenta la carga de su trozo en todas las páginas con sesión.

/** En la guía completa: el hueco `[data-overlay-guide]` de QuestHeader. Lee la propia guía. */
export function OverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  return createPortal(<GuideOverlay slug={slot.dataset.overlayGuide ?? ''} title={title} />, slot)
}

/** En una checklist: el hueco `[data-overlay-checklist]` de su franja del progreso. */
export function ChecklistOverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  return createPortal(<ChecklistOverlay title={title} />, slot)
}

/** En el Ocre: el hueco `[data-overlay-souls]` de su franja del progreso. */
export function SoulsOverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  return createPortal(<SoulsOverlay title={title} />, slot)
}
