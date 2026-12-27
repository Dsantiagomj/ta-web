// Refresca todos los datos del juego  de la última versión de dofusdude (src/lib/dofusdb/refresh-game-data.ts):
// misiones, objetos, monstruos, mazmorras, subzonas, logros y PNJ, con sus imágenes, y crea
// los metalogros y páginas de logro que falten. Solo escribe lo que cambia y nunca toca la
// «Corrección de Torre» ni lo que Torre escribió. Deja su fila en «Refrescos de datos»
// (src/lib/game-data/refresh-runs.ts) y no empieza si ya hay otro en marcha, también si lo
// lanzó el panel. Al final imprime una línea por colección y qué filas de mazmorra de lo
// publicado llevan el icono genérico (`pnpm data:dungeon-notes` imprime solo eso).
// Uso: pnpm data:refresh [--schedule] (o su nombre de antes, pnpm data:quests). La tarea
// semanal de Railway pasa --schedule (.railway/railway.ts). Escribe en la base de
// DATABASE_URL (vacía: la de pnpm db:dev). DOFUSDB_WRITE_CONCURRENCY fija cuántas
// escrituras van a la vez (por defecto 8). Sale con 1 si el refresco falla o alguna fila no
// se pudo guardar; con 0 si ya había otro en marcha. En producción, todo fallo llega
// también a Sentry (src/lib/monitoring/script-errors.ts), y si el refresco anterior se cortó
// sin acabar, también. Por eso la tarea (refresh-game-data-task.ts) se carga dentro.
// Corre con `payload run`, que carga .env y transpila TypeScript; el script arranca
// Payload por su cuenta.
import { getPayload } from 'payload'

import { scriptErrorReporter } from '@/lib/monitoring/script-errors'

import { runPayloadScript } from './payload-script'
import { noticeStalePagesOnExit } from './stale-pages-notice'

const report = scriptErrorReporter('data:refresh')
const loadTask = () => import('./refresh-game-data-task')
noticeStalePagesOnExit()

await runPayloadScript(
  async () => {
    await loadTask()
    const { default: config } = await import('@payload-config')
    return getPayload({ config })
  },
  async (payload) => (await loadTask()).refreshTask(payload, report ?? (async () => {})),
  { label: 'El refresco de los datos del juego', report },
)
