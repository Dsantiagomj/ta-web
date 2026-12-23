// Vacía lo que Next guarda de las lecturas y las páginas: la caché de datos
// (.next/cache/fetch-cache), donde unstable_cache guarda las guías leídas de Postgres
// (src/lib/guides/cache.ts), y las páginas que se guardaron al pedirlas (ISR,
// .next/server/route-cache). Nada de eso hace falta para servir: se vuelve a generar al pedirlo.
//
// El servidor de producción lo vacía en cada arranque (src/instrumentation.ts). Next apunta en la
// memoria del proceso qué etiquetas caducaron y lo pierde al reiniciar, pero el disco del
// contenedor conserva las páginas: volvía la versión anterior a lo último publicado, hasta un día.
// Así un reinicio arranca como un contenedor nuevo. Las E2E y Lighthouse CI lo vacían además
// después de sembrar (scripts/clear-data-cache.ts).
import { rmSync } from 'node:fs'
import { join } from 'node:path'

/** Relativo a la carpeta del build. */
const STORED_DIRS = ['cache/fetch-cache', 'server/route-cache']

export function clearDataCache(build = '.next'): void {
  for (const dir of STORED_DIRS) {
    rmSync(join(/* turbopackIgnore: true */ build, dir), { recursive: true, force: true })
  }
}
