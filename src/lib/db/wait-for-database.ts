/**
 * Espera a que la base conteste antes de seguir. La de dev duerme con su web, y la primera
 * conexión la despierta pero llega antes de que arranque: `payload migrate` se rendía a
 * medio segundo de que Postgres estuviera listo. Con una base despierta, sigue al primer
 * intento. Lo usa el pre-deploy (scripts/wait-for-db.ts) antes de `pnpm migrate`.
 */
export async function waitForDatabase({
  probe,
  timeoutMs = 120_000,
  intervalMs = 3_000,
  now = Date.now,
  sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  log = () => {},
}: {
  /** Abre una conexión y la cierra; falla si la base no contesta. */
  probe: () => Promise<void>
  timeoutMs?: number
  intervalMs?: number
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  log?: (line: string) => void
}): Promise<number> {
  const start = now()
  for (let attempt = 1; ; attempt++) {
    try {
      await probe()
      return attempt
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (now() - start + intervalMs > timeoutMs) {
        throw new Error(`La base no contestó en ${timeoutMs / 1000} s: ${message}`)
      }
      log(
        `Intento ${attempt}: la base aún no contesta (${message}); reintento en ${intervalMs / 1000} s.`,
      )
      await sleep(intervalMs)
    }
  }
}
