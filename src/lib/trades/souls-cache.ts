// Las almas que se pueden cambiar: las que enseña la checklist de almas publicada (la del Ocre),
// con las que Torre ocultó ya fuera. Una lectura para todos, en caché.
import { CHECKLIST_POSTER_TAG, CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { readSoulIds, readTradeCatalog } from '@/lib/checklists/queries'
import { cachedList } from '@/lib/site/cached-read'
import { dataTag } from '@/lib/site/doc-tag'

const TAGS = [CHECKLISTS_TAG, CHECKLIST_POSTER_TAG, dataTag('checklists')]

/** Sus ids de DofusDB, en el orden de la lista. Caduca con las checklists y los datos del juego. */
export const readTradeSouls: () => Promise<number[]> = cachedList('trade-souls', TAGS, readSoulIds)

/** Esa checklist, con el nombre, el sitio y la imagen de cada una, para la página de los intercambios. */
export const readTradeSoulViews = cachedList('trade-soul-views', TAGS, readTradeCatalog)
