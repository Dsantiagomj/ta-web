// Una parte de la web al día sin recargar (el tablero, los intercambios de almas): junta el canal en
// vivo (src/lib/live/client.ts) con lo que se ve en la página. El canal solo dice qué cambió; el
// contenido se pide por las rutas de siempre. Se baja aparte, con la página ya cargada, y solo si
// /api/me dice que el servidor avisa.
import { connectLive, type LiveHandlers } from '@/lib/live/client'
import { apiFetch } from '@/lib/site/api-fetch'

import { repaint, type Changed, type Follow, type NewsPage } from './news'

/** Lo que se espera a que la conversación abierta se relea. */
const PATIENCE_MS = 10_000
/** Lo que se espera antes de repetir lo que falló, y cuántas veces. */
const RETRY_MS = 5000
const RETRIES = 3
/** Con la página recién cargada basta con preguntar si algo cambió desde entonces. */
const RECENT_MS = 60_000

const listeners = new Set<LiveHandlers>()
let ready = false
let leave: (() => void) | undefined

/** Todas las partes de la página van por la misma conexión: se abre con la primera y se cierra con la última. */
function joinLive(handlers: LiveHandlers): () => void {
  listeners.add(handlers)
  if (ready) handlers.onReady(false)
  leave ??= connectLive({
    onReady: (again) => {
      ready = true
      listeners.forEach((one) => one.onReady(again))
    },
    onChange: (change) => listeners.forEach((one) => one.onChange(change)),
  })
  return () => {
    listeners.delete(handlers)
    if (listeners.size > 0) return
    leave?.()
    leave = undefined
    ready = false
  }
}

export type LivePart<News> = {
  /** De qué son sus avisos en el canal. */
  topic: string
  /** La ruta que dice lo mismo que /api/me de esta parte. */
  url: string
  page: NewsPage<News>
  /** Lo que se dice si llega un mensaje más abajo de lo que se lee. */
  below: string
  /** Lo que, además de `unread`, distingue unas novedades de otras. */
  mark: (news: News) => string
}

let watching: MutationObserver | undefined

const followWith =
  (below: string): Follow =>
  (thread, say) => {
    // Un panel cerrado sigue en la página: nadie lo está leyendo.
    if (!thread?.getClientRects().length) return false
    const list = thread.querySelector('.tb-msgs')
    const end = list?.lastElementChild
    if (!list || !end) return true
    const inView = end.getBoundingClientRect().top < innerHeight
    watching?.disconnect()
    const observer = (watching = new MutationObserver(() => {
      const last = list.lastElementChild
      // Lo que envía quien mira ya lo sigue la conversación.
      if (!last || last === end || last.matches('[data-me]')) return
      observer.disconnect()
      if (!inView) return say(below)
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      last.scrollIntoView({ block: 'nearest', behavior: still ? 'instant' : 'smooth' })
    }))
    observer.observe(list, { childList: true })
    return true
  }

const patience = () => new Promise<[false]>((done) => setTimeout(done, PATIENCE_MS, [false]))

/** Empieza a poner la página al día; devuelve cómo dejarlo. `atLoad` es lo que dijo /api/me. */
export function startLive<News extends { unread: number }>(
  { topic, url, page, below, mark }: LivePart<News>,
  atLoad: News,
): () => void {
  const loadedAt = Date.now()
  const follow = followWith(below)
  /** Lo que falta por atender; `undefined`, nada. */
  let pending: Changed | undefined
  let running = false
  let stopped = false
  let failures = 0
  let retry: ReturnType<typeof setTimeout>

  const ask = async (): Promise<News | null> => {
    const { status, data } = await apiFetch<News>(url, {
      signal: AbortSignal.timeout(PATIENCE_MS),
    })
    return status === 200 ? data : null
  }
  /** Lo que contestó el servidor o, sin respuesta, lo de antes con lo leído entretanto. */
  const settle = (fresh: News | null) => {
    if (fresh) {
      page.news = fresh
      page.read = 0
    } else page.read += page.held ?? 0
    page.held = null
    repaint(page)
  }
  /** Es otra cuenta, o /api/me volvió a decir lo que hay: vale lo suyo. */
  const forget = () => {
    page.news = undefined
    page.read = 0
    page.held = null
    repaint(page)
  }
  const tell = (who: 'conversation' | 'lists', changed: Changed): Promise<unknown[]> =>
    Promise.all([...page[who]].map((run) => run(changed, follow)))

  const join = (changed: Changed) => {
    pending = !changed || pending === null ? null : new Set([...(pending ?? []), ...changed])
  }
  const add = (changed: Changed) => {
    join(changed)
    failures = 0
    void run()
  }

  /**
   * Primero la conversación abierta se relee y se da por leída, luego se pregunta qué falta por leer, y
   * las listas al final: así nadie avisa de lo que ya se está viendo.
   */
  async function update(changed: Changed): Promise<boolean> {
    page.held ??= 0
    const read = await Promise.race([tell('conversation', changed), patience()])
    const { held } = page
    // Sin haberla podido leer, lo de esa conversación saldría como un aviso.
    let fresh = read.includes(false) ? null : await ask()
    // Se leyó otra mientras contestaba: puede que aún la cuente.
    if (fresh && page.held !== held) fresh = await ask()
    if (stopped) return true
    settle(fresh)
    void tell('lists', changed)
    return fresh !== null
  }

  /** De una en una: lo que llega mientras tanto se junta para la siguiente. */
  async function run() {
    // Tapada no se lee nada: se atiende al volver.
    if (running || document.visibilityState !== 'visible') return
    running = true
    while (pending !== undefined && !stopped) {
      const changed = pending
      pending = undefined
      if (await update(changed)) continue
      // Sigue pendiente, con lo que llegue: se repite dentro de un rato o con el siguiente aviso.
      join(changed)
      if (failures < RETRIES) {
        failures += 1
        clearTimeout(retry)
        retry = setTimeout(run, RETRY_MS * failures)
      }
      break
    }
    running = false
  }

  const onReady = async (again: boolean) => {
    if (again || Date.now() - loadedAt > RECENT_MS) return add(null)
    const [before, fresh] = [page.news ?? atLoad, await ask()]
    if (
      fresh &&
      (fresh.unread !== Math.max(before.unread - page.read, 0) || mark(fresh) !== mark(before))
    ) {
      add(null)
    }
  }

  const part = joinLive({
    onReady: (again) => void onReady(again),
    onChange: ({ topic: from, id }) => from === topic && add(new Set([id])),
  })
  const seen = () => void run()
  document.addEventListener('visibilitychange', seen)
  return () => {
    stopped = true
    clearTimeout(retry)
    document.removeEventListener('visibilitychange', seen)
    part()
    watching?.disconnect()
    forget()
  }
}
