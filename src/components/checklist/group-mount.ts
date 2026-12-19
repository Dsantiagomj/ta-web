// Dónde va el botón del grupo (PREM-7): dentro de «Progreso de» (`.ck-who`) si está, y si no (un
// solo personaje, o una cuenta gratis, donde character-ui.ts no lo pinta) solo, en la cabecera.
// «Progreso de» aparece y desaparece cuando la cuenta cambia de personajes, y se lleva consigo lo
// que lleva dentro: se vigila la cabecera para volver a poner el botón en su sitio.
import { h } from './group-dom'

export interface Mount {
  /** Pone el botón en su sitio y lo mantiene ahí. */
  show(): void
  /** Lo quita y deja de vigilar. */
  hide(): void
}

export function createMount(root: HTMLElement): Mount {
  let fallback: HTMLElement | null = null
  let wanted = false
  const observer = new MutationObserver(() => wanted && place())

  function place() {
    const who = document.querySelector<HTMLElement>('.ck-who')
    const host = document.querySelector<HTMLElement>('.ck-head > div')
    if (who) {
      if (root.parentElement !== who) who.append(root)
      if (fallback && !fallback.contains(root)) {
        fallback.remove()
        fallback = null
      }
      return
    }
    if (!host) return
    fallback ??= h('div', { class: 'gr-who' })
    if (fallback.parentElement !== host) host.append(fallback)
    if (root.parentElement !== fallback) fallback.append(root)
  }

  return {
    show() {
      if (!wanted) {
        wanted = true
        const host = document.querySelector('.ck-head > div')
        if (host) observer.observe(host, { childList: true })
      }
      place()
    },
    hide() {
      wanted = false
      observer.disconnect()
      root.remove()
      fallback?.remove()
      fallback = null
    },
  }
}
