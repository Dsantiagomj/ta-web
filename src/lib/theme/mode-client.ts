// El modo en el navegador, en su forma mínima: lo usa el interruptor de la cabecera, que va en el
// JavaScript de todas las páginas (presupuesto de 150 KB). «Sistema» vive en mode-system.ts, que
// solo carga la sección Apariencia de /cuenta.
import { MODE_COOKIE, type Mode, type ModePreference, modeCookie } from './theme'

/** Guarda lo escogido en la cookie y en localStorage. */
export function saveModePreference(preference: ModePreference): void {
  document.cookie = modeCookie(preference)
  try {
    localStorage.setItem(MODE_COOKIE, preference)
  } catch {
    // Modo privado estricto: la cookie basta.
  }
}

/** Aplica y guarda un modo explícito: deja «Sistema» si estaba escogido. */
export function applyMode(mode: Mode): void {
  const root = document.documentElement
  root.removeAttribute('data-mode-pref')
  root.setAttribute('data-mode', mode)
  saveModePreference(mode)
}
