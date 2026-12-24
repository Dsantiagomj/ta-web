// Apunta dónde quedó el lector (PREM-8), para la tarjeta «Seguir donde ibas». Solo se guarda con
// Premium (la política de privacidad lo dice así), y eso y el personaje pueden saberse después de
// que se toque algo: hasta entonces lo último espera en esta página, sin escribir nada.
import { NO_PREMIUM_EVENT } from '@/lib/browser-storage/keys'
import { localStore } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  onCharacterChange,
  readCharacters,
} from '@/lib/checklists/progress/character'

import { readResume, writeResume, type ResumeEntry } from './record'

/** El texto de un elemento en una línea. */
export const squeeze = (element: Element | null) =>
  element?.textContent?.replace(/\s+/g, ' ').trim() ?? ''

/** Lo último que se tocó y aún no quedó con su personaje, y el que había al tocarlo. */
let held: { entry: ResumeEntry; character: string | undefined } | null = null
/** La cuenta ya dijo que es Premium. */
let confirmed = false

// La cuenta dijo que no hay Premium: lo guardado lo borra la cabecera (applyPremium), y esto, lo que
// esperaba. Dura lo que la página, como lo que guarda este módulo.
if (typeof window !== 'undefined') {
  window.addEventListener(NO_PREMIUM_EVENT, () => {
    confirmed = false
    held = null
  })
}

/** `late`: lo que esperaba, que no pisa lo que otra pestaña apuntó después. */
function flush(late: boolean): void {
  const storage = localStore()
  if (!held || !storage) return
  const character = held.character ?? activeCharacter(readCharacters(storage))?.id
  // Antes de que la cuenta responda: `data-premium` dice que lo era en la visita anterior, y el
  // personaje, que nadie cerró sesión desde entonces (salir lo borra, y la pista no).
  const returning = character && document.documentElement.hasAttribute('data-premium')
  if (!confirmed && !returning) return
  const { entry } = held
  const saved = late ? readResume(storage, character ?? null) : null
  if (!saved || saved.at <= entry.at) writeResume(storage, character ?? null, entry)
  // Sin personaje todavía: cuando llegue, también es suyo.
  if (character) held = null
}

/** Lo que se acaba de tocar en esta página. */
export function keepResume(entry: Omit<ResumeEntry, 'path' | 'title' | 'at'>): void {
  const storage = localStore()
  if (!storage) return
  held = {
    entry: {
      ...entry,
      path: window.location.pathname,
      title: squeeze(document.querySelector('main h1') ?? document.querySelector('h1')),
      at: Date.now(),
    },
    character: activeCharacter(readCharacters(storage))?.id,
  }
  flush(false)
}

/** La cuenta es Premium: se guarda lo que esperaba, y desde ahora todo. Una vez por pestaña. */
export function confirmResume(): void {
  confirmed = true
  flush(true)
  onCharacterChange(() => flush(true))
}
