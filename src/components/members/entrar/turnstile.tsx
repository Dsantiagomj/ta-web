'use client'

// El widget de Cloudflare Turnstile (explícito, sin librería) para los formularios que el
// servidor protege con él: registro, reenvío de la verificación y petición de reinicio. El
// script se descarga solo cuando una de esas pantallas lo monta (nunca en una guía) y solo si
// el servidor le pasa la clave pública; sin clave (desarrollo sin Turnstile) `take` devuelve
// null y la petición va sin desafío, como la acepta el servidor sin secreto.
import { useCallback, useEffect, useMemo, useRef, type ReactElement } from 'react'

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string
  reset: (widgetId?: string) => void
  remove: (widgetId?: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<void> | undefined

/** Descarga el script una sola vez; el objeto `turnstile` se lee de `window` cada vez. */
async function loadTurnstile(): Promise<TurnstileApi> {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    if (window.turnstile) return resolve()
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => (window.turnstile ? resolve() : reject(new Error('turnstile')))
    script.onerror = () => reject(new Error('turnstile'))
    document.head.append(script)
  }).catch((error: unknown) => {
    scriptPromise = undefined
    throw error
  })
  await scriptPromise
  return window.turnstile!
}

/** Lo que da `take`: el token (o null si no hay clave) o `failed` si el desafío no pudo ni empezar. */
export type CaptchaResult = { token: string | null; failed: boolean }

const TIMEOUT_MS = 30_000

/**
 * Un widget de Turnstile y la forma de pedirle el token: `take()` espera al desafío si aún no
 * terminó, gasta el token (valen una sola vez) y deja el widget listo para el siguiente.
 */
export function useTurnstile(siteKey: string | undefined): {
  widget: ReactElement | null
  take: () => Promise<CaptchaResult>
} {
  const container = useRef<HTMLDivElement>(null)
  const api = useRef<TurnstileApi | undefined>(undefined)
  const widgetId = useRef<string | undefined>(undefined)
  const token = useRef<string | null>(null)
  const failed = useRef(false)
  const waiters = useRef<((result: CaptchaResult) => void)[]>([])

  const spend = useCallback((value: string): CaptchaResult => {
    token.current = null
    // El token ya viajó o va a viajar: el siguiente desafío empieza ahora.
    queueMicrotask(() => api.current?.reset(widgetId.current))
    return { token: value, failed: false }
  }, [])

  // Sincroniza con Cloudflare Turnstile: el script externo y el widget que pinta en el DOM.
  useEffect(() => {
    if (!siteKey || !container.current) return
    let cancelled = false
    const element = container.current
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled) return
        api.current = turnstile
        widgetId.current = turnstile.render(element, {
          sitekey: siteKey,
          // El desafío visible solo aparece si Cloudflare duda; casi nadie lo ve.
          appearance: 'interaction-only',
          language: 'es',
          callback: (value: string) => {
            failed.current = false
            token.current = value
            const waiting = waiters.current
            waiters.current = []
            if (waiting.length > 0) {
              const result = spend(value)
              for (const resolve of waiting) resolve(result)
            }
          },
          'expired-callback': () => {
            token.current = null
          },
          'error-callback': () => {
            failed.current = true
            const waiting = waiters.current
            waiters.current = []
            for (const resolve of waiting) resolve({ token: null, failed: true })
          },
        })
      })
      .catch(() => {
        failed.current = true
        const waiting = waiters.current
        waiters.current = []
        for (const resolve of waiting) resolve({ token: null, failed: true })
      })
    return () => {
      cancelled = true
      if (widgetId.current) api.current?.remove(widgetId.current)
      widgetId.current = undefined
    }
  }, [siteKey, spend])

  const take = useCallback((): Promise<CaptchaResult> => {
    if (!siteKey) return Promise.resolve({ token: null, failed: false })
    if (token.current) return Promise.resolve(spend(token.current))
    if (failed.current) return Promise.resolve({ token: null, failed: true })
    return new Promise<CaptchaResult>((resolve) => {
      const timer = setTimeout(() => {
        waiters.current = waiters.current.filter((w) => w !== done)
        resolve({ token: null, failed: true })
      }, TIMEOUT_MS)
      const done = (result: CaptchaResult) => {
        clearTimeout(timer)
        resolve(result)
      }
      waiters.current.push(done)
    })
  }, [siteKey, spend])

  const widget = useMemo(
    () => (siteKey ? <div ref={container} className="mb-turnstile" /> : null),
    [siteKey],
  )
  return { widget, take }
}
