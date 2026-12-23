// El tema en el navegador: lo usan «Apariencia» de la cabecera (picker-ui.ts) y la sección
// Apariencia de /cuenta (S7). Lo aplica en el <html> y lo guarda en la cookie y en localStorage.
// Quien lo llama ya comprobó que se puede poner (un tema de Premium, solo con el derecho).
import { localStore, writeText } from '../browser-storage/storage'
import { type Theme, THEME_COOKIE, themeCookie } from './theme'

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
  document.cookie = themeCookie(theme)
  // En modo privado estricto, la cookie basta.
  writeText(localStore(), THEME_COOKIE, theme)
}

/** Cambia el tema con un fundido de los colores donde hay View Transitions; si no, sin más. */
export function changeTheme(next: Theme): void {
  const root = document.documentElement
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.startViewTransition)
    return applyTheme(next)
  root.classList.add('vt-tema')
  document
    .startViewTransition(() => applyTheme(next))
    .finished.finally(() => root.classList.remove('vt-tema'))
}
