// Vacía lo que Next guarda de las lecturas y las páginas: la caché de datos
// (.next/cache/fetch-cache), donde unstable_cache guarda las guías leídas de Postgres
// (src/lib/guides/cache.ts), y las páginas que se guardaron al pedirlas (ISR,
// .next/server/route-cache). Las E2E y Lighthouse CI las vacían antes de `pnpm start`: la base
// acaba de sembrarse y una guía o una página guardada por una ejecución anterior (o restaurada
// por la caché de CI) no debe tapar la nueva.
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const DATA_CACHE_DIR = '.next/cache/fetch-cache'
export const PAGE_CACHE_DIR = '.next/server/route-cache'

export function clearDataCache(build = '.next'): void {
  for (const dir of [DATA_CACHE_DIR, PAGE_CACHE_DIR]) {
    rmSync(join(build, dir.replace(/^\.next\//, '')), { recursive: true, force: true })
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) clearDataCache()
