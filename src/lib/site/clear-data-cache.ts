// Borra las carpetas del build donde Next escribe las lecturas y las páginas guardadas: la caché
// de datos (.next/cache/fetch-cache) y las páginas que se guardaron al pedirlas (ISR,
// .next/server/route-cache). Nada de eso hace falta para servir: se vuelve a generar al pedirlo.
//
// Hoy no escribe ninguna: lo guardado vive en memoria (./compressed-cache.ts). Pero
// si encuentra una página ahí, la sirve, y las etiquetas que caducaron se pierden con el proceso:
// una carpeta que quedara de otra versión devolvería páginas viejas hasta un día. Por eso el
// servidor de producción las borra en cada arranque (src/instrumentation.ts), y las E2E y
// Lighthouse CI después de sembrar (scripts/clear-data-cache.ts).
import { rmSync } from 'node:fs'
import { join } from 'node:path'

/** Relativo a la carpeta del build. */
const STORED_DIRS = ['cache/fetch-cache', 'server/route-cache']

export function clearDataCache(build = '.next'): void {
  for (const dir of STORED_DIRS) {
    rmSync(join(/* turbopackIgnore: true */ build, dir), { recursive: true, force: true })
  }
}
