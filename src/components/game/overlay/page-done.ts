import { useSyncExternalStore } from 'react'

// El «Marcar como hecha» del final de la guía, visto desde la ventana: lo pinta y lo guarda
// quest-done-island.ts con el personaje activo; la ventana lo lee y lo pulsa.

export interface PageDone {
  is: boolean
  /** La isla todavía no sabe con qué personaje: aún no se puede pulsar. */
  locked: boolean
  /** El personaje activo; vacío sin sincronizar. */
  who: string
  /** Lo pulsa en la página; false si la página no lo pudo guardar. */
  toggle: () => boolean
}

const pageButton = () => document.querySelector<HTMLButtonElement>('.qd[data-qdone] .qd__btn--on')

const isOn = (button: HTMLButtonElement | null) => button?.getAttribute('aria-pressed') === 'true'

/** Lo que dice el botón, en un texto: así se compara; vacío si la guía no tiene misión. */
function read(): string {
  const button = pageButton()
  if (!button) return ''
  const who = button.querySelector('.qd__who:not([hidden]) span')?.textContent ?? ''
  return JSON.stringify([isOn(button), button.disabled, who])
}

function watch(changed: () => void) {
  const box = pageButton()?.closest('.qd')
  if (!box) return () => {}
  const observer = new MutationObserver(changed)
  observer.observe(box, {
    attributes: true,
    attributeFilter: ['aria-pressed', 'disabled', 'hidden'],
    childList: true,
    subtree: true,
  })
  return () => observer.disconnect()
}

function toggle() {
  const button = pageButton()
  const before = isOn(button)
  button?.click()
  return isOn(button) !== before
}

/** La misión de la guía con el personaje activo; null si la guía no tiene misión que marcar. */
export function usePageDone(): PageDone | null {
  const text = useSyncExternalStore(watch, read, () => '')
  if (!text) return null
  const [is, locked, who] = JSON.parse(text) as [boolean, boolean, string]
  return { is, locked, who, toggle }
}
