// La tarea de `pnpm data:refresh`: scripts/refresh-game-data.ts la carga cuando ya hay quien
// avise de un fallo, también de uno al cargar la configuración o al leer las opciones.
import type { Payload } from 'payload'

import { dungeonNoteReport } from '@/lib/achievements/dungeon-report'
import { dungeonReportLines } from '@/lib/achievements/dungeon-report-lines'
import { refreshGameData } from '@/lib/dofusdb/refresh-game-data'
import { writeConcurrencyFromEnv } from '@/lib/dofusdb/refresh-quests'
import { triggerFromArgs } from '@/lib/game-data/refresh-run-values'
import { startGameDataRefresh } from '@/lib/game-data/refresh-runs'

// Antes de arrancar Payload: un valor mal escrito falla en el acto.
const concurrency = writeConcurrencyFromEnv(process.env)
const trigger = triggerFromArgs(process.argv.slice(2))
const started = Date.now()
const log = (message: string) => console.log(message)

export async function refreshTask(
  payload: Payload,
  report: (error: unknown) => Promise<void>,
): Promise<void> {
  const start = await startGameDataRefresh(payload, {
    trigger,
    log,
    refresh: (write) => refreshGameData(payload, { concurrency, log: write }),
  })
  // Su proceso murió (sin memoria, un despliegue) y no pudo avisar: lo hace el siguiente.
  if (start.cut) await report(new Error('El refresco anterior se cortó sin acabar'))
  if (start.status === 'busy') {
    console.log(`Ya hay un refresco en marcha desde ${start.running.startedAt}; no empiezo otro.`)
    return
  }

  const run = await start.done
  console.log(`Acabó en ${((Date.now() - started) / 1000).toFixed(1)} s.`)
  if (run.report) console.log(run.report)
  if (run.status === 'failed') throw new Error(run.error ?? 'el refresco falló')

  // Las filas de mazmorra de las páginas de logro, guías de Dofus y guías de misión
  // publicadas, clasificadas como las pinta cada página. Las demás llevan el icono
  // genérico hasta que Torre escriba la mazmorra con su nombre o el de su jefe, o la
  // elija a mano en la guía («Mazmorras de las notas», en Necesitarás).
  for (const line of dungeonReportLines(await dungeonNoteReport(payload))) console.log(line)

  if (run.status === 'partial') {
    throw new Error('Algunas filas no se pudieron guardar; mira el registro.')
  }
}
