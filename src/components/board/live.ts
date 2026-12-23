// El tablero al día sin recargar: junta el canal en vivo (src/lib/live/client.ts) con lo que se ve en
// la página. El canal solo dice qué anuncio cambió; el contenido se pide por las rutas de siempre. Se
// baja aparte, con el botón de la cuenta, solo si /api/me dice que el servidor avisa (`board.live`).
import { BOARD_TOPIC } from '@/lib/board/limits'
import { connectLive } from '@/lib/live/client'
import { apiFetch } from '@/lib/site/api-fetch'

import {
  forgetNews,
  heldReads,
  hold,
  newsNow,
  settle,
  tellPage,
  unreadNow,
  type Changed,
  type News,
} from './news'

/** Lo que se espera a que la conversación abierta se relea. */
const PATIENCE_MS = 10_000
/** Lo que se espera antes de repetir lo que falló, y cuántas veces. */
const RETRY_MS = 5000
const RETRIES = 3
/** Con la página recién cargada basta con preguntar si algo cambió desde entonces. */
const RECENT_MS = 60_000

async function ask(): Promise<News | null> {
  const { status, data } = await apiFetch<News>('/api/tablero/novedades', {
    signal: AbortSignal.timeout(PATIENCE_MS),
  })
  return status === 200 ? data : null
}

const patience = () => new Promise<[false]>((done) => setTimeout(done, PATIENCE_MS, [false]))

/** Empieza a poner la página al día; devuelve cómo dejarlo. `atLoad` es lo que dijo /api/me. */
export function startBoardLive(atLoad: News): () => void {
  const loadedAt = Date.now()
  /** Lo que falta por atender; `undefined`, nada. */
  let pending: Changed | undefined
  let running = false
  let stopped = false
  let failures = 0
  let retry: ReturnType<typeof setTimeout>

  const add = (changed: Changed) => {
    pending = !changed || pending === null ? null : new Set([...(pending ?? []), ...changed])
    void run()
  }

  /** Relee la conversación abierta y, cuando ya está leída, pregunta qué falta. */
  async function update(changed: Changed): Promise<boolean> {
    hold()
    const read = await Promise.race([tellPage('conversation', changed), patience()])
    // Sin haberla podido leer, lo de esa conversación saldría como un aviso.
    const reads = heldReads()
    let fresh = read.includes(false) ? null : await ask()
    // Se leyó otra mientras contestaba: puede que aún la cuente.
    if (fresh && heldReads() !== reads) fresh = await ask()
    if (stopped) return true
    settle(fresh)
    void tellPage('lists', changed)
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
      if (await update(changed)) failures = 0
      else if (failures < RETRIES) {
        failures += 1
        clearTimeout(retry)
        retry = setTimeout(add, RETRY_MS * failures, changed)
      }
    }
    running = false
  }

  const onReady = async (again: boolean) => {
    if (again || Date.now() - loadedAt > RECENT_MS) return add(null)
    const [before, fresh] = [newsNow(atLoad), await ask()]
    if (
      fresh &&
      (fresh.unread !== unreadNow(atLoad.unread) ||
        fresh.latest?.id !== before.latest?.id ||
        fresh.added?.id !== before.added?.id)
    ) {
      add(null)
    }
  }

  const leave = connectLive({
    onReady: (again) => void onReady(again),
    onChange: ({ topic, id }) => topic === BOARD_TOPIC && add(new Set([id])),
  })
  const seen = () => void run()
  document.addEventListener('visibilitychange', seen)
  return () => {
    stopped = true
    clearTimeout(retry)
    document.removeEventListener('visibilitychange', seen)
    leave()
    forgetNews()
  }
}
