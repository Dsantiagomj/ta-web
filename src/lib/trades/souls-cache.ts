// Las almas que se pueden cambiar: las que enseña la checklist de almas publicada (la del Ocre),
// con las que Torre ocultó ya fuera. Una lectura para todos, en caché.
import { CHECKLIST_POSTER_TAG, CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { readSoulIds } from '@/lib/checklists/queries'
import { cachedList } from '@/lib/site/cached-read'
import { dataTag } from '@/lib/site/doc-tag'

/** Sus ids de DofusDB, en el orden de la lista. Caduca con las checklists y los datos del juego. */
export const readTradeSouls: () => Promise<number[]> = cachedList(
  'trade-souls',
  [CHECKLISTS_TAG, CHECKLIST_POSTER_TAG, dataTag('checklists')],
  readSoulIds,
)
