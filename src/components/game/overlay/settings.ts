import { useSyncExternalStore } from 'react'

import { OVERLAY_SETTINGS_KEY, OVERLAY_SIZE_KEY } from '@/lib/browser-storage/keys'
import { jsonText, localStore, readText, removeKey, writeText } from '@/lib/browser-storage/storage'

// Los ajustes de «Encima del juego» (DESIGN.md, Game overlay), los mismos para la ventana de una
// guía y la de una checklist. Se guardan en el navegador y se van al cerrar sesión, con lo demás.

export interface OverlaySettings {
  /** Cómo salen las capturas de cada paso al llegar a él. */
  shots: 'hidden' | 'small' | 'wide'
  size: '1' | '2' | '3'
  /** El modo de la ventana: el de la web, o siempre uno. */
  mode: 'page' | 'light' | 'dark'
  /** Qué hace la checklist al marcar «Hecha». */
  after: 'next' | 'stay'
}

const VALUES: { [K in keyof OverlaySettings]: readonly OverlaySettings[K][] } = {
  shots: ['hidden', 'small', 'wide'],
  size: ['1', '2', '3'],
  mode: ['page', 'light', 'dark'],
  after: ['next', 'stay'],
}

const DEFAULTS: OverlaySettings = { shots: 'hidden', size: '2', mode: 'page', after: 'next' }

const savedValues = jsonText(
  (raw) => (raw ?? {}) as Partial<Record<keyof OverlaySettings, unknown>>,
)

/** Lo guardado, valor a valor: lo que no se reconoce vuelve al de fábrica. */
function parseSettings(text: string | null, oldSize: string | null): OverlaySettings {
  const saved = savedValues(text)
  const pick = <K extends keyof OverlaySettings>(key: K, value: unknown = saved[key]) =>
    VALUES[key].find((one) => one === value) ?? DEFAULTS[key]
  return {
    shots: pick('shots'),
    // Sin ajustes guardados, el tamaño que se escogió con «Aa», antes de que los hubiera.
    size: pick('size', saved.size ?? oldSize),
    mode: pick('mode'),
    after: pick('after'),
  }
}

/** Lo escogido que el navegador no dejó guardar: vale mientras la página esté abierta. */
let unsaved: string | null = null
let last: { text: string | null; oldSize: string | null; settings: OverlaySettings } | null = null

/** Los ajustes de ahora: el mismo objeto mientras no cambie lo guardado. */
export function overlaySettings(): OverlaySettings {
  const text = unsaved ?? readText(localStore(), OVERLAY_SETTINGS_KEY) ?? null
  const oldSize = readText(localStore(), OVERLAY_SIZE_KEY) ?? null
  if (!last || last.text !== text || last.oldSize !== oldSize) {
    last = { text, oldSize, settings: parseSettings(text, oldSize) }
  }
  return last.settings
}

const listeners = new Set<() => void>()
const tell = () => {
  for (const listener of listeners) listener()
}

export function setSetting<K extends keyof OverlaySettings>(key: K, value: OverlaySettings[K]) {
  const text = JSON.stringify({ ...overlaySettings(), [key]: value })
  const saved = writeText(localStore(), OVERLAY_SETTINGS_KEY, text) === 'ok'
  unsaved = saved ? null : text
  // El tamaño de antes ya va con los demás.
  if (saved) removeKey(localStore(), OVERLAY_SIZE_KEY)
  tell()
}

/** Avisa de cada cambio, también de los de otra pestaña con su ventana abierta. */
export function onSettingsChange(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', tell)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', tell)
  }
}

export const useOverlaySettings = () =>
  useSyncExternalStore(onSettingsChange, overlaySettings, () => DEFAULTS)
