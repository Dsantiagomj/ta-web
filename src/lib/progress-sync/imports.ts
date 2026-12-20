// Las importaciones que se pueden deshacer (UX-02) vistas desde el navegador: empezar una en un
// personaje, subirle entradas sin pasar por la cola, listarlas y deshacer una. Como transport.ts,
// solo conoce la forma de las respuestas de /api/progress/imports (AGENTS.md, Undoable imports).
import { chunkEntries, type SyncEntry } from './entries'
import { pushEntries, type FetchLike } from './transport'

export const IMPORTS_URL = '/api/progress/imports'

export type ImportProfile = { id: string; name: string }

export type StartResult =
  | { status: 'ok'; id: string; profile: ImportProfile }
  /** La sesión ya no vale. */
  | { status: 'session' }
  /** Ese personaje no guarda sin Premium. */
  | { status: 'read-only' }
  | { status: 'failed' }

const send = async (
  fetcher: FetchLike,
  url: string,
  init: RequestInit = {},
): Promise<Response | null> => {
  try {
    return await fetcher(url, { credentials: 'same-origin', cache: 'no-store', ...init })
  } catch {
    return null
  }
}

const bodyOf = async (response: Response): Promise<Record<string, unknown> | null> => {
  try {
    const body: unknown = await response.json()
    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Empieza una importación en ese personaje (sin él, el principal). */
export async function startImport(fetcher: FetchLike, profile?: string): Promise<StartResult> {
  const response = await send(fetcher, IMPORTS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile ? { profile } : {}),
  })
  if (!response) return { status: 'failed' }
  if (response.status === 401) return { status: 'session' }
  const body = await bodyOf(response)
  if (response.status === 403 && body?.error === 'profile_read_only') return { status: 'read-only' }
  if (!response.ok || typeof body?.id !== 'string') return { status: 'failed' }
  const target = body.profile as Partial<ImportProfile> | undefined
  if (typeof target?.id !== 'string' || typeof target.name !== 'string') return { status: 'failed' }
  return { status: 'ok', id: body.id, profile: { id: target.id, name: target.name } }
}

export type ImportSummary = {
  id: string
  profile: ImportProfile
  createdAt: string
  undoneAt: string | null
  changed: number
}

export type ListResult =
  { status: 'ok'; imports: ImportSummary[] } | { status: 'session' } | { status: 'failed' }

/** Las importaciones del miembro de los últimos 30 días, la más reciente antes. */
export async function listImports(fetcher: FetchLike): Promise<ListResult> {
  const response = await send(fetcher, IMPORTS_URL)
  if (!response) return { status: 'failed' }
  if (response.status === 401) return { status: 'session' }
  const body = response.ok ? await bodyOf(response) : null
  if (!Array.isArray(body?.imports)) return { status: 'failed' }
  return { status: 'ok', imports: body.imports as ImportSummary[] }
}

export type UndoResult =
  | { status: 'ok'; restored: number; kept: number }
  | { status: 'already-undone' }
  /** Ya no se puede deshacer: pasaron los 30 días o no es de esta cuenta. */
  | { status: 'not-found' }
  | { status: 'session' }
  | { status: 'failed' }

/** Deshace una importación: lo que cambió y nadie tocó después vuelve a como estaba. */
export async function undoImport(fetcher: FetchLike, id: string): Promise<UndoResult> {
  const response = await send(fetcher, `${IMPORTS_URL}/${encodeURIComponent(id)}/undo`, {
    method: 'POST',
  })
  if (!response) return { status: 'failed' }
  if (response.status === 401) return { status: 'session' }
  if (response.status === 409) return { status: 'already-undone' }
  if (response.status === 404) return { status: 'not-found' }
  const body = response.ok ? await bodyOf(response) : null
  if (typeof body?.restored !== 'number' || typeof body.kept !== 'number')
    return { status: 'failed' }
  return { status: 'ok', restored: body.restored, kept: body.kept }
}

export type UploadResult = 'ok' | 'session' | 'closed' | 'full' | 'read-only' | 'failed'

/** Cuántas veces se intenta un trozo sin red o con el servidor fallando, y la espera inicial. */
const ATTEMPTS = 3
const RETRY_MS = 1000
/** Más de esto esperando a un 429 no compensa: se da por fallido y se puede repetir. */
const MAX_RATE_WAIT_MS = 60_000

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Sube entradas directamente a una importación, en trozos (sin la cola: sirve para un personaje
 * que no es el de este navegador). Lo que el servidor señala como inválido se suelta; lo demás
 * se reintenta un par de veces. Para en lo que reintentar no arregla.
 */
export async function uploadImport(
  entries: SyncEntry[],
  options: {
    fetcher: FetchLike
    importId: string
    profile?: string
    onProgress?: (ratio: number) => void
  },
): Promise<UploadResult> {
  const { fetcher, importId, profile, onProgress } = options
  const total = entries.length
  let done = 0

  async function put(chunk: SyncEntry[]): Promise<UploadResult> {
    for (let attempt = 1; ; attempt++) {
      const result = await pushEntries(chunk, fetcher, { importId, ...(profile && { profile }) })
      switch (result.status) {
        case 'ok':
          done += chunk.length
          onProgress?.(total === 0 ? 1 : done / total)
          return 'ok'
        case 'unauthorized':
          return 'session'
        case 'import-closed':
          return 'closed'
        case 'profile-full':
          return 'full'
        case 'read-only':
          return 'read-only'
        case 'stop':
          return 'failed'
        case 'rejected': {
          const bad = new Set(result.indexes)
          done += bad.size
          const rest = chunk.filter((_, index) => !bad.has(index))
          return rest.length > 0 ? put(rest) : 'ok'
        }
        case 'too-large': {
          if (chunk.length === 1) {
            done += 1
            return 'ok'
          }
          const middle = Math.ceil(chunk.length / 2)
          const first = await put(chunk.slice(0, middle))
          return first === 'ok' ? put(chunk.slice(middle)) : first
        }
        case 'rate-limited':
          if (result.retryAfterMs > MAX_RATE_WAIT_MS || attempt >= ATTEMPTS) return 'failed'
          await sleep(result.retryAfterMs)
          break
        case 'retry':
          if (attempt >= ATTEMPTS) return 'failed'
          await sleep(RETRY_MS * 2 ** (attempt - 1))
          break
      }
    }
  }

  for (const chunk of chunkEntries(entries)) {
    const outcome = await put(chunk)
    if (outcome !== 'ok') return outcome
  }
  onProgress?.(1)
  return 'ok'
}
