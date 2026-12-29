import {
  NO_PREMIUM_EVENT,
  OFFLINE_KEY,
  RESUME_KEY,
  SHARED_UNTIL_KEY,
  STATE_KEY,
} from '@/lib/browser-storage/keys'
import { localStore, readText, removeKey, writeText } from '@/lib/browser-storage/storage'
import type { Me } from '@/lib/site/me'
import { PREMIUM_HINT_COOKIE, isPremiumTheme } from '@/lib/theme/premium-themes'
import {
  MODE_COOKIE_ATTRIBUTES,
  THEME_COOKIE,
  isFreeTheme,
  resolveMode,
  resolveTheme,
  type Theme,
} from '@/lib/theme/theme'
import { changeTheme } from '@/lib/theme/theme-client'

import { modeName, themePickerLabel } from './strings'

// Lo que hace «Apariencia», el desplegable de la cabecera (ThemePicker.tsx). HeaderIsland lo
// carga con import() la primera vez que se usa el botón, así que no pesa en la carga de la
// página. El interruptor de modo de dentro es otra isla (ModeToggle) y se cuida solo. También
// lleva el derecho a los temas de Premium (applyPremium), que llama AccountSlot con la respuesta de
// /api/me; sin sesión, de paso borra las copias sin conexión que quedaran (PREM-14).

type Focus = 'checked' | 'last'

const root = document.documentElement
const installed = new WeakSet<HTMLElement>()

function parts(wrap: HTMLElement) {
  return {
    button: wrap.querySelector<HTMLButtonElement>('.tp-btn')!,
    pop: wrap.querySelector<HTMLElement>('.tp-pop')!,
    items: [...wrap.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')],
    modeName: wrap.querySelector<HTMLElement>('[data-mode-name]'),
  }
}

/**
 * Sin sesión (la respuesta de /api/me lo dice, no un fallo de red) no quedan copias sin conexión
 * en el dispositivo: si las hay, se borran. Va aquí y no en AccountSlot porque este módulo ya se
 * baja después de /api/me, y AccountSlot pesa en el presupuesto de JS de todas las páginas.
 */
function forgetLeftoverCopies() {
  if (!readText(localStore(), OFFLINE_KEY)) return
  void import('@/lib/offline/start').then((m) => m.forgetThisDevice()).catch(() => {})
}

/** Un tema que se puede poner: los gratis siempre; los de Premium, con data-premium en <html>. */
function choosable(theme: string | undefined): theme is Theme {
  return isFreeTheme(theme) || (isPremiumTheme(theme) && root.hasAttribute('data-premium'))
}

/** Pone el botón, el nombre del modo y las muestras al día con el tema y el modo de <html>. */
export function sync(wrap: HTMLElement) {
  const theme = resolveTheme(root.getAttribute('data-theme'), { premium: true })
  const mode = resolveMode(root.getAttribute('data-mode'))
  const { button, items, modeName: modeLabel } = parts(wrap)
  wrap.setAttribute('data-current', theme)
  wrap.setAttribute('data-current-mode', mode)
  button.setAttribute('aria-label', themePickerLabel(theme, mode))
  if (modeLabel) modeLabel.textContent = modeName(mode)
  for (const item of items) {
    const checked = item.dataset.setTheme === theme
    item.setAttribute('aria-checked', String(checked))
    // Solo la muestra marcada entra con Tab (foco itinerante); las demás, con las flechas.
    item.tabIndex = checked ? 0 : -1
    item.querySelector('[data-theme]')?.setAttribute('data-mode', mode)
    if (isPremiumTheme(item.dataset.setTheme)) {
      item.setAttribute('aria-disabled', String(!choosable(item.dataset.setTheme)))
    }
  }
}

function isOpen(wrap: HTMLElement) {
  return !parts(wrap).pop.hidden
}

function close(wrap: HTMLElement, returnFocus: boolean) {
  const { button, pop } = parts(wrap)
  if (pop.hidden) return
  pop.hidden = true
  button.setAttribute('aria-expanded', 'false')
  if (returnFocus) button.focus()
}

/** Abre el menú con el foco en el tema actual o en el último. */
export function open(wrap: HTMLElement, focus: Focus = 'checked') {
  install(wrap)
  sync(wrap)
  const { button, pop, items } = parts(wrap)
  pop.hidden = false
  button.setAttribute('aria-expanded', 'true')
  const checked = items.find((item) => item.getAttribute('aria-checked') === 'true')
  ;(focus === 'last' ? items.at(-1) : (checked ?? items[0]))?.focus()
}

export function toggle(wrap: HTMLElement) {
  if (isOpen(wrap)) close(wrap, false)
  else open(wrap)
}

/** Las escuchas del menú y del documento, una sola vez por selector. */
function install(wrap: HTMLElement) {
  if (installed.has(wrap)) return
  installed.add(wrap)
  const { pop, items } = parts(wrap)

  pop.addEventListener('click', (event) => {
    const theme = (event.target as HTMLElement).closest<HTMLElement>('[data-set-theme]')?.dataset
      .setTheme
    if (choosable(theme)) changeTheme(theme)
  })

  // Las muestras van en una fila: izquierda y derecha las recorren, igual que arriba y abajo.
  pop.addEventListener('keydown', (event) => {
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    if (at === -1) return
    const next = {
      ArrowRight: (at + 1) % items.length,
      ArrowDown: (at + 1) % items.length,
      ArrowLeft: (at - 1 + items.length) % items.length,
      ArrowUp: (at - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    items[next].focus()
  })

  // Cuando el foco sale del desplegable (Tab, Mayús+Tab o un clic en otro control), se cierra;
  // entre el interruptor de modo y las muestras no, porque siguen dentro. Sin destino (la
  // ventana pierde el foco) se queda abierto.
  wrap.addEventListener('focusout', (event) => {
    const to = event.relatedTarget
    if (isOpen(wrap) && to instanceof Node && !wrap.contains(to)) close(wrap, false)
  })

  // Escape y un clic fuera cierran y devuelven el foco al botón, salvo que el clic lo haya
  // llevado a otro sitio.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen(wrap)) close(wrap, true)
  })
  document.addEventListener('click', (event) => {
    if (!isOpen(wrap) || wrap.contains(event.target as Node)) return
    const active = document.activeElement
    close(wrap, !active || active === document.body)
  })

  // El tema o el modo pueden cambiar con el menú abierto (el interruptor de modo), y el derecho
  // a los temas de Premium cuando responde /api/me (data-premium).
  new MutationObserver(() => sync(wrap)).observe(root, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-mode', 'data-premium'],
  })
}

/**
 * Sin Premium no queda por dónde iba nadie («Seguir donde ibas»): la política de privacidad dice que
 * esa clave solo se usa con él. Lo que espere en la página lo suelta resume/keep.ts con el evento.
 */
function forgetResume() {
  removeKey(localStore(), RESUME_KEY)
  window.dispatchEvent(new Event(NO_PREMIUM_EVENT))
}

/**
 * El derecho a los temas de Premium (ENT-4). Las páginas se guardan una vez para todos (ISR) y
 * el servidor no lee cookies, así que el script del <head> solo tiene la pista de Premium para
 * pintar un tema de Premium antes del primer pintado. Esto es la comprobación: AccountSlot lo
 * llama con cada respuesta de /api/me y deja el tema que corresponde al derecho (resolveTheme),
 * la pista y data-premium (lo que lee el selector). Sin `signedIn` la respuesta no dice nada y
 * no se toca. La elección del visitante (la cookie ta-theme) tampoco: si vuelve a ser Premium,
 * su tema vuelve. Vive aquí y no en un módulo propio para que AccountSlot reuse la carga de este
 * trozo: otro import() pesaba en el JS de la guía.
 */
export function applyPremium(me: Me): void {
  if (typeof me.signedIn !== 'boolean') return
  if (!me.signedIn) forgetLeftoverCopies()
  const premium = me.signedIn && me.premium
  document.cookie = premium
    ? `${PREMIUM_HINT_COOKIE}=1; ${MODE_COOKIE_ATTRIBUTES}`
    : `${PREMIUM_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
  // Antes que data-premium, que es lo que miran las checklists para volver a pintarse.
  // Con la sesión caducada el progreso sigue aquí, y lo que compartía también: hasta ahora.
  const lost = root.hasAttribute('data-premium') && readText(localStore(), STATE_KEY) && Date.now()
  const until = me.signedIn ? me.sharedUntil : lost
  if (until) writeText(localStore(), SHARED_UNTIL_KEY, String(until))
  else if (me.signedIn) removeKey(localStore(), SHARED_UNTIL_KEY)
  root.toggleAttribute('data-premium', premium)
  // Que hay sesión, con o sin Premium: /premium no pide crear una cuenta a quien ya la tiene.
  root.toggleAttribute('data-member', me.signedIn)
  if (!premium) forgetResume()
  const saved = new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`).exec(document.cookie)?.[1]
  const theme = resolveTheme(saved, { premium })
  if (root.getAttribute('data-theme') === theme) return
  root.setAttribute('data-theme', theme)
  // El nombre del engranaje dice el tema: se pone al día aunque el desplegable no se haya abierto.
  const picker = document.querySelector<HTMLElement>('[data-theme-picker]')
  if (picker) sync(picker)
}
