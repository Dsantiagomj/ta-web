'use client'

import { createPortal } from 'react-dom'

import { GuideOverlay } from './GuideOverlay'

/**
 * «Encima del juego» en la guía completa (PREM-5, DESIGN.md, Game overlay): la página ISR deja un
 * hueco vacío (`[data-overlay-guide]` en QuestHeader) y el botón de la cuenta baja este trozo solo
 * con Premium, que lo pinta dentro con un portal. Lee la guía de la propia página (readGuide).
 */
export function OverlayPortal({ slot, title }: { slot: HTMLElement; title: string }) {
  return createPortal(<GuideOverlay slug={slot.dataset.overlayGuide ?? ''} title={title} />, slot)
}
