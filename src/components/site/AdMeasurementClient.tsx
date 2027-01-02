'use client'

import { useEffect } from 'react'

import { track } from '@/lib/analytics/track'

declare global {
  interface Window {
    // Clave ausente: sin emitir; true: pendiente; false: consumida. El cargador comprueba
    // si la clave existe: borrarla permitiría repetir el evento en el mismo documento.
    __taAdSignals?: Partial<Record<'ready' | 'adsense_loaded' | 'seedtag_loaded', boolean>>
  }
}

// Los dos elementos están dentro de un contenedor oculto. Comparamos el estilo propio,
// no el tamaño, que será cero para ambos. Ninguno ocupa espacio ni recibe clics.
async function visualProbe() {
  const box = document.createElement('div')
  box.hidden = true
  const control = document.createElement('div')
  const bait = document.createElement('div')
  bait.className = 'adsbox ad-banner ad-placement'
  box.append(control, bait)
  document.body.append(box)
  try {
    // Los filtros con MutationObserver reciben la inserción al terminar la tarea actual.
    await new Promise((resolve) => setTimeout(resolve, 0))
    if (!control.isConnected || getComputedStyle(control).display === 'none') return 'unknown'
    return !bait.isConnected || getComputedStyle(bait).display === 'none' ? 'hidden' : 'visible'
  } finally {
    box.remove()
  }
}

// Dos archivos de texto idénticos de nuestro dominio. No ejecutamos el contenido.
// Un error HTTP, una redirección o una espera agotada no son pruebas de bloqueo.
async function probe(path: string) {
  let signal: AbortSignal | undefined
  try {
    signal = AbortSignal.timeout(3000)
    const response = await fetch(path, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal,
    })
    return response.ok && !response.redirected && (await response.text()).trim() === '// ok'
      ? 'ok'
      : 'unknown'
  } catch {
    return !signal || signal.aborted ? 'unknown' : 'failed'
  }
}

async function networkProbe() {
  const check = () => Promise.all([probe('/measurement-control.js'), probe('/ads/banner.js')])
  const [control, bait] = await check()
  if (control !== 'ok') return 'unknown'
  if (bait !== 'failed') return bait

  // Un fallo aislado puede ser de la conexión. Solo cuenta si vuelve a fallar la misma ruta.
  const [retryControl, retryBait] = await check()
  return retryControl === 'ok' && retryBait === 'failed' ? 'filtered' : 'unknown'
}

async function measure() {
  try {
    const [visual, network] = await Promise.all([visualProbe(), networkProbe()])
    if (visual === 'hidden' || network === 'filtered') {
      track('adblock_detected', { visual, network })
    } else if (visual === 'visible' && network === 'ok') {
      track('adblock_clear', { visual, network })
    } else {
      track('adblock_unknown', { visual, network })
    }
  } catch {
    track('adblock_unknown')
  }
}

function consumeSignals() {
  const signals = window.__taAdSignals
  if (!signals) return
  if (signals.ready) {
    signals.ready = false
    void measure()
  }
  for (const name of ['adsense_loaded', 'seedtag_loaded'] as const) {
    if (!signals[name]) continue
    signals[name] = false
    track(name)
  }
}

export default function AdMeasurementClient() {
  // El cargador del documento avisa al confirmar el perfil y al cargar cada script.
  useEffect(() => {
    window.addEventListener('ta:ad-signal', consumeSignals)
    consumeSignals()
    return () => window.removeEventListener('ta:ad-signal', consumeSignals)
  }, [])
  return null
}
