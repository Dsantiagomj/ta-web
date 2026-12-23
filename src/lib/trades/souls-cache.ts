// Las almas que se pueden cambiar: las que enseña la checklist de almas publicada (la del Ocre),
// con las que Torre ocultó ya fuera. Una lectura para todos, en caché.
import { unstable_cache } from 'next/cache'

import { CHECKLIST_POSTER_TAG, CHECKLISTS_REVALIDATE, CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { readSoulIds } from '@/lib/checklists/queries'
import { dataTag } from '@/lib/site/doc-tag'

/** Sus ids de DofusDB, en el orden de la lista. Caduca con las checklists y los datos del juego. */
export const readTradeSouls: () => Promise<number[]> = unstable_cache(
  async () => {
    const [{ getPayload }, { default: config }] = await Promise.all([
      import('payload'),
      import('@payload-config'),
    ])
    return readSoulIds(await getPayload({ config }))
  },
  ['trade-souls'],
  {
    tags: [CHECKLISTS_TAG, CHECKLIST_POSTER_TAG, dataTag('checklists')],
    revalidate: CHECKLISTS_REVALIDATE,
  },
)
