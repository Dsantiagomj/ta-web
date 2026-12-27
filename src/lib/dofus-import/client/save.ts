// Guarda las misiones leídas en un personaje: la misma entrada que escribe «Marcar como hecha»
// (../../checklists/progress/quest-done.ts), dentro de una importación que se puede deshacer.
import type { SyncEntry } from '@/lib/progress-sync/entries'
import { startImport, uploadImport, type UploadResult } from '@/lib/progress-sync/imports'
import { pullEntries, type FetchLike } from '@/lib/progress-sync/transport'

/** Una importación que quedó a medias: el reintento en el mismo personaje sigue en ella. */
export interface Unfinished {
  importId: string
  profile: string
  /** Sus misiones antes de empezar: al reintentar, las que sí subieron también salen hechas. */
  before: ReadonlyMap<string, SyncEntry>
  /** Las que se mandaron y con qué hora: si se desmarcan antes de reintentar, se quitan. */
  sent: ReadonlyMap<string, number>
}

export type SaveResult =
  /** `changed`: si se escribió algo; un reintento puede solo quitar, con `added` a cero. */
  | { status: 'ok'; added: number; already: number; changed: boolean }
  | { status: Exclude<UploadResult, 'ok'>; unfinished?: Unfinished }

const isDone = (entry: SyncEntry | undefined) =>
  (entry?.value as { o?: unknown } | undefined)?.o === 'done'

export async function saveQuests(
  quests: readonly number[],
  {
    fetcher,
    profile,
    unfinished,
  }: { fetcher: FetchLike; profile: string; unfinished?: Unfinished },
): Promise<SaveResult> {
  const open = unfinished?.profile === profile ? unfinished : undefined
  const now = await pullEntries(fetcher, undefined, profile)
  if (now.status !== 'ok') {
    const status = now.status === 'unauthorized' ? 'session' : 'failed'
    return { status, ...(open && { unfinished: open }) }
  }
  // Las que ya tenía se quedan como están: con su fecha y con la checklist que las marcó.
  const current = new Map(
    now.entries.filter(({ kind, removed }) => kind === 'quest' && !removed).map((e) => [e.key, e]),
  )
  const before = open?.before ?? current
  const wanted = new Set(quests.map(String))
  const added = [...wanted]
    .filter((key) => !isDone(current.get(key)))
    .map((key): SyncEntry => ({ kind: 'quest', key, at: now.now, value: { o: 'done' } }))
  // Lo que subió el intento anterior y ya no se quiere vuelve a como estaba, si nadie lo tocó.
  const dropped = [...(open?.sent ?? [])]
    .filter(([key, at]) => !wanted.has(key) && current.get(key)?.at === at)
    .map(([key]): SyncEntry => {
      const prior = before.get(key)
      return {
        kind: 'quest',
        key,
        at: now.now,
        ...(prior ? { value: prior.value } : { removed: true }),
      }
    })
  const entries = [...dropped, ...added]
  const already = [...wanted].filter((key) => isDone(before.get(key))).length
  const saved = { added: wanted.size - already, already, changed: entries.length > 0 }
  if (entries.length === 0) return { status: 'ok', ...saved }

  let importId = open?.importId
  if (!importId) {
    const started = await startImport(fetcher, profile)
    if (started.status !== 'ok') return { status: started.status }
    importId = started.id
  }
  const uploaded = await uploadImport(entries, { fetcher, importId, profile })
  if (uploaded === 'ok') return { status: 'ok', ...saved }
  if (uploaded === 'closed') return { status: uploaded }
  const sent = new Map([...(open?.sent ?? []), ...added.map(({ key, at }) => [key, at] as const)])
  return { status: uploaded, unfinished: { importId, profile, before, sent } }
}
