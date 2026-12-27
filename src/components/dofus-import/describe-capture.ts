import type { Catalog } from '@/lib/dofus-import/catalog'
import { ASKS, type Capture } from '@/lib/dofus-import/client/captures'
import type { CaptureRead } from '@/lib/dofus-import/read'

import { importStrings } from './import-strings'

const s = importStrings.captures

export interface CaptureText {
  title: string
  detail?: string
  /** El jugador tiene que hacer algo con ella. */
  bad?: boolean
  /** Lo que hay que responder que sí para que cuente. */
  question?: string
}

/** Lo que se dice de cada captura, junto a su miniatura. */
export function describeCapture(
  { state, read, accepted }: Pick<Capture, 'state' | 'read' | 'accepted'>,
  catalog: Pick<Catalog, 'achievementCategoryNames'>,
): CaptureText {
  if (state === 'queued') return { title: s.queued }
  if (state === 'reading') return { title: s.readingOne }
  if (state === 'failed' || !read) return { title: s.failed, detail: s.failedHint, bad: true }
  if (read.kind === 'unknown') return { title: s.unknown, detail: s.unknownHint, bad: true }
  if (read.issue === 'in-progress')
    return { title: s.inProgress, detail: s.inProgressHint, bad: true }
  if (read.issue === 'account') return { title: s.account, detail: s.accountHint, bad: true }
  const question = read.issue && !accepted && ASKS.has(read.issue) ? s.asks[read.issue] : undefined
  return { ...summaryOf(read, catalog), ...(question && { question }) }
}

function summaryOf(
  read: Exclude<CaptureRead, { kind: 'unknown' }>,
  catalog: Pick<Catalog, 'achievementCategoryNames'>,
): CaptureText {
  if (read.kind === 'achievements') {
    const done = read.rows.filter((row) => row.done).length
    const pending = read.rows.length - done
    const complete = read.complete.flatMap((id) => catalog.achievementCategoryNames.get(id) ?? [])
    return {
      title: s.achievements(done),
      detail: sentences([
        pending > 0 && s.pending(pending),
        complete.length > 0 && s.complete(complete.join(', ')),
      ]),
    }
  }
  if (read.rows.length === 0) return { title: s.groups(read.groups.length), detail: s.groupsHint }
  const sure = read.rows.filter((row) => row.sure).length
  const doubtful = read.rows.length - sure
  return {
    title: s.questsRead(sure),
    detail: sentences([doubtful > 0 && s.rowsToCheck(doubtful)]),
  }
}

const sentences = (parts: (string | false)[]) => parts.filter(Boolean).join(' ') || undefined
