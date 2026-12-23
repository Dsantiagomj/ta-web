// El lado del navegador del canal en vivo (`GET /api/en-vivo`, hub.ts): una conexión por pestaña a la
// vista. No importa nada del servidor. Si el canal falla, la página se queda como sin él: se pone al
// día al recargar.
import type { LiveChange } from './hub'

const LIVE_URL = '/api/en-vivo'

/** Tras cargar la página, para no competir con ella. */
export const START_MS = 3000
/** Sin el primer envío en este tiempo, alguien lo está guardando por el camino. */
export const FIRST_MS = 8000
/** El servidor late cada 25 s (BEAT_MS): con más silencio, la conexión está muerta. */
export const SILENCE_MS = 60_000
/** Con la pestaña tapada menos que esto, la conexión se queda: cambiar de ventana no cuesta nada. */
export const HIDDEN_MS = 30_000
/** Una conexión que duró esto iba bien: la siguiente empieza a contar de cero. */
export const STEADY_MS = 60_000
/** Los fallos seguidos que se aguantan antes de dejarlo. */
export const MAX_FAILURES = 5

/**
 * Lo que se espera antes de volver, tras `failures` fallos seguidos: al azar, para que al reiniciar el
 * servidor no vuelvan todas las pestañas a la vez, y el doble cada vez.
 */
export const waitFor = (failures: number): number =>
  Math.min((1000 + Math.random() * 9000) * 2 ** (failures - 1), 5 * 60_000)

export type LiveHandlers = {
  /** Entró. `again`: ya había entrado antes, así que pudo perderse algo. */
  onReady: (again: boolean) => void
  onChange: (change: LiveChange) => void
}

/** Entra cuando la página ya cargó y se ve; devuelve cómo dejarlo. */
export function connectLive({ onReady, onChange }: LiveHandlers): () => void {
  const page = new AbortController()
  const { signal } = page
  let source: EventSource | null = null
  let failures = 0
  let readyAt = 0
  let again = false
  let warned = false
  let started = false
  let hiddenAt = 0
  let guard: ReturnType<typeof setTimeout>
  let retry: ReturnType<typeof setTimeout>
  let cover: ReturnType<typeof setTimeout>

  const visible = () => document.visibilityState === 'visible'
  const leave = () => {
    clearTimeout(guard)
    clearTimeout(retry)
    source?.close()
    source = null
  }
  /** Se cortó, no entró o calla. Con cualquier otro estado que 200, también con el 204 de apagado. */
  const fail = () => {
    leave()
    if (readyAt && Date.now() - readyAt > STEADY_MS) failures = 0
    readyAt = 0
    failures += 1
    if (failures < MAX_FAILURES) {
      retry = setTimeout(enter, waitFor(failures))
    } else if (!warned) {
      warned = true
      console.warn('Los avisos en vivo no llegan: la página se pone al día al recargar.')
    }
  }
  const alive = (ms = SILENCE_MS) => {
    clearTimeout(guard)
    guard = setTimeout(fail, ms)
  }
  function enter() {
    if (source || !started || signal.aborted || !visible()) return
    clearTimeout(retry)
    source = new EventSource(LIVE_URL)
    alive(FIRST_MS)
    source.onerror = fail
    source.addEventListener('latido', () => alive())
    source.addEventListener('listo', () => {
      alive()
      readyAt = Date.now()
      onReady(again)
      again = true
    })
    source.addEventListener('cambio', (event) => {
      alive()
      onChange(JSON.parse((event as MessageEvent<string>).data) as LiveChange)
    })
    // La sesión acabó, o hay demasiadas pestañas: hasta que se vuelva a mirar esta, no insiste.
    source.addEventListener('fin', leave)
  }
  /** Se vuelve a mirar la página. Si ya se dejó por imposible, un solo intento más. */
  const back = (fresh: boolean) => {
    clearTimeout(cover)
    if (fresh) leave()
    if (source) return
    failures = Math.min(failures, MAX_FAILURES - 1)
    enter()
  }

  document.addEventListener(
    'visibilitychange',
    () => {
      if (visible()) return back(Date.now() - hiddenAt > HIDDEN_MS)
      hiddenAt = Date.now()
      clearTimeout(cover)
      cover = setTimeout(leave, HIDDEN_MS)
    },
    { signal },
  )
  // Con una conexión abierta el navegador no guarda la página para «atrás».
  window.addEventListener('pagehide', leave, { signal })
  window.addEventListener('pageshow', (event) => event.persisted && back(true), { signal })
  window.addEventListener('online', () => back(true), { signal })

  let first: ReturnType<typeof setTimeout>
  const start = () => {
    first = setTimeout(() => {
      started = true
      enter()
    }, START_MS)
  }
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true, signal })

  return () => {
    page.abort()
    clearTimeout(first)
    clearTimeout(cover)
    leave()
  }
}
