// El modo en el navegador, en su forma mínima: lo usa el interruptor de la cabecera, que va en el
// JavaScript de todas las páginas (presupuesto de 155 KB). «Sistema» vive en mode-system.ts, que
// solo carga la sección Apariencia de /cuenta.
import { localStore, writeText } from '../browser-storage/storage'
import { MODE_COOKIE, type Mode, type ModePreference, modeCookie } from './theme'

/** Guarda lo escogido en la cookie y en localStorage. */
export function saveModePreference(preference: ModePreference): void {
  document.cookie = modeCookie(preference)
  // En modo privado estricto, la cookie basta.
  writeText(localStore(), MODE_COOKIE, preference)
}

/** Aplica y guarda un modo explícito: deja «Sistema» si estaba escogido. */
export function applyMode(mode: Mode): void {
  const root = document.documentElement
  root.removeAttribute('data-mode-pref')
  root.setAttribute('data-mode', mode)
  saveModePreference(mode)
}
