// Las escenas de la cabecera sobre el HTML del servidor (docs/agents/design/shell.md, Header). La
// isla de la cabecera carga este módulo la primera vez que el ratón, el foco o el dedo llegan a la
// barra o al menú del móvil: así no pesa en ninguna página.
import { wake } from '@/components/home/scene-ui'
import { isStill } from '@/components/home/tabs-ui'
import { seeLatestNews } from '@/lib/news/seen'

/** Lo que espera el ratón sobre otra sección antes de cambiar de escena. */
const HOVER = 90
const FOLD = 320
const FOCUSABLE = 'a[href], button'
const KEYS = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End']

const target = (button: Element) =>
  document.getElementById(button.getAttribute('aria-controls') ?? '')

const current = () =>
  document.querySelector<HTMLElement>('[data-site-header] [data-opens][aria-expanded="true"]')

let header: HTMLElement | undefined

/** Enseña el sitio `place` de una escena; los dibujos llegan la primera vez. */
function show(scene: string, place: string) {
  for (const img of header!.querySelectorAll<HTMLImageElement>('.scenes img')) {
    const on = img.dataset.scene === scene && img.dataset.place === place
    if (on) wake(img)
    img.toggleAttribute('data-on', on)
  }
}

/** El alto del fondo y el sitio de la marca, que siguen a la escena abierta. */
function measure() {
  const button = current()
  header!.style.setProperty('--scene-h', `${button ? (target(button)?.offsetHeight ?? 0) : 0}px`)
  if (!button) return
  const { left, width } = button.getBoundingClientRect()
  header!.style.setProperty('--mark-x', `${left}px`)
  header!.style.setProperty('--mark-w', `${width}px`)
}

const watch = new ResizeObserver(measure)

/** Cierra la escena abierta; con `restore`, el foco vuelve al botón que la abrió. */
export function close(restore = false) {
  const button = current()
  if (!button) return
  button.setAttribute('aria-expanded', 'false')
  const panel = target(button)
  if (panel) {
    watch.unobserve(panel)
    panel.hidden = true
  }
  header!.removeAttribute('data-scene')
  measure()
  if (restore) button.focus({ preventScroll: true })
}

function open(button: HTMLElement) {
  const before = current()
  const panel = target(button)
  if (!panel || before === button) return
  if (before) {
    before.setAttribute('aria-expanded', 'false')
    const old = target(before)
    if (old) {
      watch.unobserve(old)
      old.hidden = true
    }
  }
  button.setAttribute('aria-expanded', 'true')
  panel.hidden = false
  if (button.dataset.opens === 'novedades') seeLatestNews()
  header!.dataset.scene = button.dataset.opens
  show(button.dataset.opens!, '0')
  measure()
  watch.observe(panel)
}

/** Abre la escena de un botón de la barra, o la cierra si ya estaba abierta. */
export function toggle(button: HTMLElement) {
  if (button === current()) close()
  else open(button)
}

/**
 * Flechas, Inicio y Fin en la escena abierta: desde su botón, abajo entra a lo primero; dentro,
 * recorren sus enlaces y botones en orden.
 */
function moveFocus(event: KeyboardEvent, button: HTMLElement) {
  if (!KEYS.includes(event.key)) return
  const items = [...(target(button)?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
  const at = items.indexOf(document.activeElement as HTMLElement)
  if (items.length === 0 || (at === -1 && document.activeElement !== button)) return
  event.preventDefault()
  const last = items.length - 1
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? last
        : ['ArrowDown', 'ArrowRight'].includes(event.key)
          ? Math.min(at + 1, last)
          : Math.max(at - 1, 0)
  items[next].focus()
}

/** Escucha la barra, una sola vez: la cabecera sigue montada al cambiar de página. */
export function start(bar: HTMLElement) {
  if (header) return
  header = bar
  let hover = 0
  let pressing = false

  bar.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return
    const at = event.target as HTMLElement
    const place = at.closest<HTMLElement>('.panel [data-place]')
    if (place) show(bar.dataset.scene!, place.dataset.place!)
    clearTimeout(hover)
    const button = at.closest<HTMLElement>('.np[data-opens]')
    // Con una escena abierta, basta pasar por otra sección.
    if (button && current()?.matches('.np') && button !== current())
      hover = window.setTimeout(() => open(button), HOVER)
  })
  bar.addEventListener('pointerleave', () => clearTimeout(hover))
  bar.addEventListener('focusin', (event) => {
    const place = (event.target as HTMLElement).closest<HTMLElement>('.panel [data-place]')
    if (place) show(bar.dataset.scene!, place.dataset.place!)
  })
  // Al pulsar otro botón de la barra el foco sale antes del clic: ese clic decide, no el foco.
  document.addEventListener('pointerdown', () => (pressing = true), true)
  document.addEventListener('pointerup', () => (pressing = false), true)
  document.addEventListener('pointercancel', () => (pressing = false), true)
  bar.addEventListener('focusout', (event) => {
    const button = current()
    const to = event.relatedTarget as Element | null
    // Un diálogo que sale de la escena (el de cerrar sesión) no la cierra.
    if (!button || !to || pressing || to.closest('dialog')) return
    if (to !== button && !target(button)?.contains(to)) close()
  })
  document.addEventListener('click', (event) => {
    const at = event.target as HTMLElement
    if (at.closest('dialog')) return
    // El layout sigue montado al navegar: un enlace de la escena la cierra.
    if (!at.closest('[data-opens]') && (!at.closest('.panel') || at.closest('a[href]'))) close()
  })
  document.addEventListener('keydown', (event) => {
    const button = current()
    // Lo que ya usó la escena (Escape en la lista de personajes) no la cierra.
    if (!button || event.defaultPrevented || document.querySelector('dialog[open]')) return
    if (event.key === 'Escape') return close(true)
    // La cuenta lleva sus propias teclas (CharacterPicker).
    if (button.matches('.np')) moveFocus(event, button)
  })
  window.addEventListener('resize', measure)
}

const folding = new WeakMap<Element, Animation>()

function fold(button: HTMLElement, opening: boolean) {
  const box = target(button)
  if (!box) return
  const from = box.hidden ? 0 : box.offsetHeight
  folding.get(box)?.cancel()
  button.setAttribute('aria-expanded', String(opening))
  box.hidden = false
  const to = opening ? box.offsetHeight : 0
  const run = box.animate([{ height: `${from}px` }, { height: `${to}px` }], {
    duration: isStill() ? 0 : FOLD,
    easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
  })
  folding.set(box, run)
  run.finished.then(
    () => {
      box.hidden = !opening
      // La que se cierra arriba sube el botón pulsado: vuelve a la vista si se salió.
      if (opening)
        button.scrollIntoView({ block: 'nearest', behavior: isStill() ? 'auto' : 'smooth' })
    },
    // Cancelada: se pulsó otra vez antes de acabar.
    () => {},
  )
}

/** Abre o cierra una franja del menú del móvil; abrir una cierra las demás. */
export function toggleStrip(button: HTMLElement) {
  const opening = button.getAttribute('aria-expanded') !== 'true'
  for (const other of document.querySelectorAll<HTMLElement>('.strip__b[aria-expanded="true"]'))
    if (other !== button) fold(other, false)
  fold(button, opening)
  if (opening && button.getAttribute('aria-controls') === 'sheet-novedades') seeLatestNews()
}
