// El pre-deploy de Railway (`pnpm migrate:deploy`): espera a que la base conteste y luego
// `pnpm migrate` migra. La base de dev duerme con su web; sin esta espera, la migración la
// despertaba y se rendía antes de que arrancara (src/lib/db/wait-for-database.ts).
// La URL es la de `pnpm migrate` (src/lib/db/database-url.ts, DATABASE_CONNECTION=direct): ese
// módulo no se importa aquí porque node no resuelve sus imports sin extensión.
import pg from 'pg'

import { waitForDatabase } from '../src/lib/db/wait-for-database.ts'

const url = process.env.DATABASE_URL_DIRECT?.trim() || process.env.DATABASE_URL?.trim()
if (!url) {
  console.error('Falta DATABASE_URL: no hay base a la que esperar.')
  process.exit(1)
}

try {
  const attempts = await waitForDatabase({
    probe: async () => {
      const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5_000 })
      try {
        await client.connect()
        await client.query('SELECT 1')
      } finally {
        await client.end().catch(() => {})
      }
    },
    log: (line) => console.log(line),
  })
  console.log(`La base contesta (intento ${attempts}).`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
