// ANA-1: los eventos propios del embudo de cuentas (registro e importación del progreso). Salen
// por `window.taTrack`, que define el script de Umami (umami.ts); sin Umami (el entorno dev, o
// sin configurar) no existe y no se manda nada. Nunca viaja nada que identifique a la persona
// (S9): un valor con «@» se quita antes de enviar. Sin dependencias, para no pesar en las islas.

export type TrackEvent =
  | 'signup_start'
  | 'signup_done'
  | 'import_offered'
  | 'import_done'
  | 'adblock_clear'
  | 'adblock_detected'
  | 'adblock_unknown'
  | 'adsense_loaded'
  | 'seedtag_loaded'
export type TrackData = Record<string, string | number | boolean>

declare global {
  interface Window {
    taTrack?: (name: string, data?: TrackData) => void
  }
}

export function track(name: TrackEvent, data?: TrackData): void {
  if (typeof window === 'undefined' || typeof window.taTrack !== 'function') return
  const clean =
    data &&
    Object.fromEntries(
      Object.entries(data).filter(
        ([, value]) => !(typeof value === 'string' && value.includes('@')),
      ),
    )
  try {
    window.taTrack(name, clean)
  } catch {
    // La analítica nunca rompe la pantalla.
  }
}
