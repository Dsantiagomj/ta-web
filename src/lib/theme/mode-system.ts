// El modo con «Sistema» (S7), para la sección Apariencia de /cuenta. data-mode siempre es claro u
// oscuro; con «Sistema», data-mode-pref="system" y data-mode sigue a prefers-color-scheme. El
// script del <head> (mode-script.ts) hace lo mismo antes del primer pintado.
import { applyMode, saveModePreference } from './mode-client'
import { type Mode, type ModePreference, resolveMode } from './theme'

const LIGHT_QUERY = '(prefers-color-scheme: light)'

/** El modo del sistema operativo: claro si lo pide; si no (o sin matchMedia), oscuro. */
export function systemMode(): Mode {
  return typeof matchMedia === 'function' && matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark'
}

/** Lo que escogió el visitante, leído del <html>. */
export function currentModePreference(): ModePreference {
  const root = document.documentElement
  if (root.getAttribute('data-mode-pref') === 'system') return 'system'
  return resolveMode(root.getAttribute('data-mode'))
}

let following = false

/** Con «Sistema», un cambio del sistema cambia data-mode; se engancha una sola vez. */
function followSystem() {
  if (following || typeof matchMedia !== 'function') return
  following = true
  matchMedia(LIGHT_QUERY).addEventListener('change', () => {
    const root = document.documentElement
    if (root.getAttribute('data-mode-pref') === 'system') {
      root.setAttribute('data-mode', systemMode())
    }
  })
}

/** Aplica y guarda lo escogido: en el <html>, la cookie y localStorage. */
export function applyModePreference(preference: ModePreference): void {
  if (preference !== 'system') return applyMode(preference)
  const root = document.documentElement
  root.setAttribute('data-mode-pref', 'system')
  root.setAttribute('data-mode', systemMode())
  followSystem()
  saveModePreference('system')
}
