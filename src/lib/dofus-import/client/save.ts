// Guarda las misiones leídas en un personaje: la misma entrada que escribe «Marcar como hecha»
// (../../checklists/progress/quest-done.ts), dentro de una importación que se puede deshacer.
import type { SyncEntry } from '@/lib/progress-sync/entries'
import { startImport, uploadImport, type UploadResult } from '@/lib/progress-sync/imports'
import { pullEntries, type FetchLike } from '@/lib/progress-sync/transport'

/** Una importación que quedó a medias: el reintento en el mismo personaje sigue en ella. */
export interface Unfinished {
  importId: string
  profile: string
  /** Las que ya tenía antes de empezar: al reintentar, las que sí subieron también salen hechas. */
  had: ReadonlySet<string>
}

export type SaveResult =
  | { status: 'ok'; added: number; already: number }
  | { status: Exclude<UploadResult, 'ok'>; unfinished?: Unfinished }

const isDone = ({ kind, removed, value }: SyncEntry) =>
  kind === 'quest' && !removed && (value as { o?: unknown } | undefined)?.o === 'done'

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
  if (now.status === 'unauthorized') return { status: 'session' }
  if (now.status !== 'ok') return { status: 'failed', ...(open && { unfinished: open }) }
  // Las que ya tenía se quedan como están: con su fecha y con la checklist que las marcó.
  const done = new Set(now.entries.filter(isDone).map(({ key }) => key))
  const entries = quests.flatMap((id): SyncEntry[] => {
    const key = String(id)
    return done.has(key) ? [] : [{ kind: 'quest', key, at: now.now, value: { o: 'done' } }]
  })
  const had = open?.had ?? done
  const already = quests.filter((id) => had.has(String(id))).length
  const saved = { added: quests.length - already, already }
  if (entries.length === 0) return { status: 'ok', ...saved }

  let importId = open?.importId
  if (!importId) {
    const started = await startImport(fetcher, profile)
    if (started.status !== 'ok') return { status: started.status }
    importId = started.id
  }
  const uploaded = await uploadImport(entries, { fetcher, importId, profile })
  if (uploaded === 'ok') return { status: 'ok', ...saved }
  return {
    status: uploaded,
    ...(uploaded !== 'closed' && { unfinished: { importId, profile, had } }),
  }
}
