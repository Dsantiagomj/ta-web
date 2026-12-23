// El emisor de los avisos en vivo: quién tiene una pestaña a la vista y por dónde decirle que algo
// cambió (`GET /api/en-vivo`, http.ts). Vive en la memoria de este proceso y no pregunta nada a la
// base: mientras no pasa nada, una conexión solo cuesta su latido.
//
// CON MÁS DE UNA RÉPLICA NO BASTA: lo que se escribe en una no llegaría a quien está conectado a
// otra. Hoy `web` corre con una sola (.railway/railway.ts); antes de subirlas hay que repartir los
// avisos entre procesos, por ejemplo con LISTEN/NOTIFY de Postgres dentro de `tell` y de los cierres.
//
// Es de cualquier parte de la web: un aviso dice de qué es (`topic`) y qué cambió (`id`), nunca el
// contenido, que se pide por su ruta de siempre, con sus permisos. A quién se le dice lo decide quien
// llama (el tablero, src/lib/board/announce.ts), después de confirmar su escritura.

export type LiveChange = { topic: string; id: string }

/** Cada cuánto late: Cloudflare corta a los 100 s sin nada. */
export const BEAT_MS = 25_000
/**
 * Cuánto dura una conexión, al azar entre los dos. Al volver a entrar se mira otra vez la sesión, así
 * que ninguna sobrevive a la suya más que esto, aunque caduque sin que nadie la cierre.
 */
export const MIN_LIFE_MS = 10 * 60_000
export const MAX_LIFE_MS = 14 * 60_000
/** Una por pestaña a la vista: nadie llega a tantas. */
export const MAX_PER_MEMBER = 8
export const MAX_TOTAL = 3000
/** Lo que se le guarda a quien no lee. Con más, se le corta. */
export const STUCK_CHUNKS = 32

const encoder = new TextEncoder()
const event = (name: string, data: string) => encoder.encode(`event: ${name}\ndata: ${data}\n\n`)
const READY = event('listo', '1')
/** Por qué se acabó, y con eso el navegador sabe si volver a entrar (client.ts). */
export type LiveEnd = 'sesion' | 'pestanas'
const BYE: Record<LiveEnd, Uint8Array> = {
  sesion: event('fin', '"sesion"'),
  pestanas: event('fin', '"pestanas"'),
}
/** Un aviso y no un comentario: el navegador lo ve, y sabe que la conexión sigue viva. */
const BEAT = event('latido', '1')

type Connection = {
  memberId: string
  sessionId: string
  endsAt: number
  controller: ReadableStreamDefaultController<Uint8Array>
}
type Hub = {
  members: Map<string, Set<Connection>>
  total: number
  timer: ReturnType<typeof setInterval> | undefined
  closing: boolean
}

// Una sola por proceso: Next puede meter este módulo en varios trozos, uno por ruta.
const shared = globalThis as unknown as { __taLive?: Hub }
const hub: Hub = (shared.__taLive ??= {
  members: new Map(),
  total: 0,
  timer: undefined,
  closing: false,
})

const all = () => [...hub.members.values()].flatMap((connections) => [...connections])

/** Ya no cuenta; `false` si ya se había ido. */
function forget(connection: Connection): boolean {
  const own = hub.members.get(connection.memberId)
  if (!own?.delete(connection)) return false
  if (own.size === 0) hub.members.delete(connection.memberId)
  hub.total -= 1
  if (hub.total === 0) {
    clearInterval(hub.timer)
    hub.timer = undefined
  }
  return true
}

function send(connection: Connection, chunk: Uint8Array): void {
  if ((connection.controller.desiredSize ?? 0) > 0) return connection.controller.enqueue(chunk)
  // No lee: cortar suelta también el socket, que cerrando con educación esperaría a que leyera.
  if (forget(connection)) {
    connection.controller.error(new DOMException('No lee los avisos', 'AbortError'))
  }
}

function close(connection: Connection, why?: LiveEnd): void {
  if (why) send(connection, BYE[why])
  if (forget(connection)) connection.controller.close()
}

function beat(): void {
  const now = Date.now()
  for (const connection of all()) {
    if (now >= connection.endsAt) close(connection)
    else send(connection, BEAT)
  }
}

/**
 * Una conexión nueva, ya apuntada; `null` si el servidor no admite más o se está apagando. Con la
 * sesión comprobada, `admit` le hace sitio entre las de su cuenta.
 */
export function openStream({
  memberId,
  sessionId,
}: {
  memberId: string
  sessionId: string
}): { stream: ReadableStream<Uint8Array>; admit: () => void; close: () => void } | null {
  const own = hub.members.get(memberId) ?? new Set()
  if (hub.closing || hub.total >= MAX_TOTAL) return null
  let connection!: Connection
  const stream = new ReadableStream<Uint8Array>(
    {
      start(controller) {
        const life = MIN_LIFE_MS + Math.random() * (MAX_LIFE_MS - MIN_LIFE_MS)
        connection = { memberId, sessionId, endsAt: Date.now() + life, controller }
      },
      cancel: () => void forget(connection),
    },
    new CountQueuingStrategy({ highWaterMark: STUCK_CHUNKS }),
  )
  hub.members.set(memberId, own.add(connection))
  hub.total += 1
  hub.timer ??= setInterval(beat, BEAT_MS)
  send(connection, READY)
  return {
    stream,
    admit: () => {
      // La más vieja deja su sitio: puede ser de un aparato que se fue sin despedirse.
      while (own.has(connection) && own.size > MAX_PER_MEMBER) close([...own][0]!, 'pestanas')
    },
    close: () => close(connection),
  }
}

/** Si hay alguien a quien decirle algo: sin nadie, quien avisa no pregunta nada a la base. */
export const anyoneConnected = (): boolean => hub.total > 0
export const connectionCount = (): number => hub.total

/** Les dice a estos miembros, en todas sus pestañas, que algo cambió. */
export function tell(memberIds: Iterable<string>, change: LiveChange): void {
  const chunk = event('cambio', JSON.stringify(change))
  for (const id of new Set(memberIds)) {
    for (const connection of [...(hub.members.get(id) ?? [])]) send(connection, chunk)
  }
}

/** Una sesión que terminó: salió, o la cerraron desde otro aparato. */
export function endSession(sessionId: string): void {
  for (const connection of all())
    if (connection.sessionId === sessionId) close(connection, 'sesion')
}

/** Una cuenta que se borró o se bloqueó. */
export function endMember(memberId: string): void {
  for (const connection of [...(hub.members.get(memberId) ?? [])]) close(connection, 'sesion')
}

/** El servidor se apaga: Next espera a que acaben las respuestas abiertas, y estas no acaban solas. */
export function shutDown(): void {
  hub.closing = true
  for (const connection of all()) close(connection)
}

/** Deshace `shutDown`, para las pruebas. */
export function reopen(): void {
  hub.closing = false
}
