// Arranca Payload, corre la tarea de un script de `payload run` y lo cierra. `payload run` sale
// con 0 cuando el script termina sin lanzar, así que el fallo se marca con exit(1), también si
// Payload no arranca o no se cierra.

interface Closable {
  destroy(): Promise<void>
}

interface Options {
  /** Qué hace el script, para el mensaje de error: «El informe de las notas de mazmorra». */
  label: string
  exit?: (code: number) => void
  log?: (...values: unknown[]) => void
  /** Avisa fuera de cada fallo antes de salir (src/lib/monitoring/script-errors.ts). */
  report?: (error: unknown) => Promise<void>
}

export async function runPayloadScript<P extends Closable>(
  start: () => Promise<P>,
  task: (payload: P) => Promise<void>,
  { label, exit = (code) => process.exit(code), log = console.error, report }: Options,
): Promise<void> {
  let payload: P | undefined
  let failed = false
  const fail = async (message: string, error: unknown) => {
    failed = true
    log(message, error)
    try {
      await report?.(error)
    } catch (reportError) {
      log('No se pudo avisar del fallo:', reportError)
    }
  }
  try {
    payload = await start()
    await task(payload)
  } catch (error) {
    await fail(`${label} falló:`, error)
  }
  try {
    await payload?.destroy()
  } catch (error) {
    await fail('No se pudo cerrar Payload:', error)
  }
  if (failed) exit(1)
}
