// El derecho a los temas de Premium en el navegador (ENT-4). Las páginas se guardan una vez para
// todos (ISR) y el servidor no lee cookies, así que el script del <head> solo tiene la pista de
// Premium para pintar un tema de Premium antes del primer pintado. Esto es la comprobación: lo
// llama AccountSlot con cada respuesta de /api/me y deja el tema que corresponde al derecho
// (resolveTheme), la pista y data-premium (lo que lee el selector). La elección del visitante
// (la cookie ta-theme) no se toca: si vuelve a ser Premium, su tema vuelve.
import { PREMIUM_HINT_COOKIE } from './premium-themes'
import { MODE_COOKIE_ATTRIBUTES, THEME_COOKIE, resolveTheme } from './theme'

export function applyThemeEntitlement(premium: boolean): void {
  const root = document.documentElement
  document.cookie = premium
    ? `${PREMIUM_HINT_COOKIE}=1; ${MODE_COOKIE_ATTRIBUTES}`
    : `${PREMIUM_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
  root.toggleAttribute('data-premium', premium)
  const saved = new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`).exec(document.cookie)?.[1]
  const theme = resolveTheme(saved, { premium })
  if (root.getAttribute('data-theme') === theme) return
  root.setAttribute('data-theme', theme)
  // El nombre del engranaje dice el tema: se pone al día (su módulo solo baja en este caso, raro).
  const picker = document.querySelector<HTMLElement>('[data-theme-picker]')
  if (picker) void import('@/components/theme-picker/picker-ui').then((ui) => ui.sync(picker))
}
