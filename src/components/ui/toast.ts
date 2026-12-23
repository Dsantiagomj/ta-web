/**
 * El aviso corto de abajo (`.toast` en globals.css): uno solo por documento, para islas de React
 * y de DOM. Va en la capa superior (popover), encima de cualquier diálogo y del anuncio fijo.
 */

/** Lo que el aviso deja hacer con un botón al lado del texto («Deshacer»). */
export interface ToastAction {
  label: string
  run: () => void
}

interface Toast {
  el: HTMLElement
  /** Mira si el diálogo que lo lleva se cierra o se quita de la página. */
  watch: MutationObserver
  timer?: ReturnType<typeof setTimeout>
  /** Qué aviso se ve: cerrar uno viejo no toca al nuevo. */
  turn: number
}

/** Lo que dura (DESIGN.md, Toast): lo que se tarda en leerlo, y más si trae un botón. */
export const toastMs = (text: string, action = false) =>
  Math.max(action ? 8000 : 4000, text.length * 60)

/** El fundido de salida; el texto se queda hasta que termina. */
const LEAVE_MS = 300

const toasts = new WeakMap<Document, Toast>()

function create(doc: Document): Toast {
  const el = doc.createElement('p')
  el.className = 'toast'
  el.setAttribute('role', 'status')
  el.setAttribute('popover', 'manual')
  const watch = new MutationObserver(() => {
    if (el.closest('dialog')?.open !== true || !el.isConnected) place(toast, doc)
  })
  const toast: Toast = { el, watch, turn: 0 }
  toasts.set(doc, toast)
  return toast
}

/**
 * Con un diálogo abierto, lo de fuera queda inerte: el aviso va dentro de él, donde se anuncia y
 * se puede pulsar. Si el diálogo se cierra antes, vuelve a la página.
 */
function place({ el, watch }: Toast, doc: Document) {
  const host =
    doc.activeElement?.closest('dialog[open]') ??
    [...doc.querySelectorAll('dialog[open]')].at(-1) ??
    doc.body
  watch.disconnect()
  if (el.parentElement !== host) host.append(el)
  // Reabrirlo lo pone encima de lo que se abrió después de él.
  el.hidePopover?.()
  el.showPopover?.()
  if (host !== doc.body) {
    watch.observe(doc.body, { childList: true, subtree: true, attributeFilter: ['open'] })
  }
}

/**
 * Deja la región en la página, vacía: algunos lectores de pantalla solo anuncian lo que cambia en
 * una que ya estaba. Las islas la llaman al arrancar.
 */
export function prepareToast(doc: Document = document): void {
  if (!toasts.get(doc)?.el.isConnected) place(toasts.get(doc) ?? create(doc), doc)
}

/**
 * Dice algo abajo, al centro, y se va solo; uno nuevo reemplaza al anterior. Devuelve cómo
 * cerrarlo antes. `doc` es el documento de una ventana aparte («Encima del juego»).
 */
export function showToast(
  text: string,
  { action, doc = document }: { action?: ToastAction; doc?: Document } = {},
): () => void {
  const toast = toasts.get(doc) ?? create(doc)
  const { el } = toast
  const turn = ++toast.turn
  const from = doc.activeElement as HTMLElement | null

  const close = () => {
    if (turn !== toast.turn) return
    clearTimeout(toast.timer)
    toast.watch.disconnect()
    el.removeAttribute('data-visible')
    // Mientras se va, su botón ya no se pulsa ni recibe el foco.
    el.inert = true
    toast.timer = setTimeout(() => el.replaceChildren(), LEAVE_MS)
  }

  clearTimeout(toast.timer)
  place(toast, doc)
  el.inert = false
  el.textContent = text
  if (action) {
    const button = doc.createElement('button')
    button.type = 'button'
    button.className = 'toast__act'
    button.textContent = action.label
    button.addEventListener('click', () => {
      // El foco vuelve a donde estaba: el botón se va con el aviso.
      if (el.contains(doc.activeElement) && !el.contains(from)) from?.focus?.()
      close()
      action.run()
    })
    el.append(' ', button)
  }
  el.setAttribute('data-visible', '')
  toast.timer = setTimeout(close, toastMs(text, !!action))
  return close
}
