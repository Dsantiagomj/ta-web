// Las dos formas de guardar en la caché de datos de Next lo que el sitio lee de Payload
// (AGENTS.md, Revalidate on publish): la página de un documento, por su slug, y una lista o un
// índice que sale en muchas páginas. Duran un día (./data-cache.ts); lo que las cambia antes es
// su etiqueta, que caducan los hooks del panel.
//
// Solo cuenta la clave, no el código de la función (keyedRead, ./shared-read.ts): cada lectura
// necesita la suya (tests/unit/cache-keys.test.ts).
//
// Con la caché vacía, lo que varias peticiones piden a la vez se lee una sola vez (./shared-read.ts).
import { unstable_cache } from 'next/cache'
import type { Payload } from 'payload'

import { warnNearCacheLimit, type CachedRead } from './cache-size'
import { DATA_CACHE_REVALIDATE } from './data-cache'
import { dataTag, docTag, type PageCollection } from './doc-tag'
import { keyedRead, sharedDocumentRead, sharedRead } from './shared-read'

/**
 * Payload con la configuración del sitio. Se carga al leer: importarla arriba haría un ciclo con
 * las colecciones, que montan endpoints que usan estas lecturas.
 */
export async function sitePayload(): Promise<Payload> {
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  return getPayload({ config })
}

interface CachedDoc<T> extends Pick<CachedRead, 'area' | 'trimIn'> {
  key: string
  collection: PageCollection
  /** Cómo se dice en el aviso de tamaño: «La guía», delante del slug. */
  label: string
  read: (slug: string) => Promise<T>
}

/**
 * Lo publicado de la página de un documento, con la etiqueta del propio documento y la de los
 * datos de todos los de su tipo (./doc-tag.ts). Avisa antes de llegar a los 2 MB
 * (./cache-size.ts).
 */
export function cachedDoc<T>({ key, collection, label, area, trimIn, read }: CachedDoc<T>) {
  return (slug: string): Promise<T> =>
    unstable_cache(
      keyedRead(() =>
        sharedDocumentRead(`${key}:${slug}`, async () =>
          warnNearCacheLimit({ area, slug, label: `${label} ${slug}`, trimIn }, await read(slug)),
        ),
      ),
      [key, slug],
      {
        tags: [docTag(collection, slug), dataTag(collection)],
        revalidate: DATA_CACHE_REVALIDATE,
      },
    )()
}

/** Una lista o un índice, con las etiquetas de todo lo que enseña. */
export function cachedList<T>(
  key: string,
  tags: string[],
  read: (payload: Payload) => Promise<T>,
): () => Promise<T> {
  return unstable_cache(
    keyedRead(() => sharedRead(key, async () => read(await sitePayload()))),
    [key],
    {
      tags,
      revalidate: DATA_CACHE_REVALIDATE,
    },
  )
}
