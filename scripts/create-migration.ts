// Crea una migración con `payload migrate:create` y deja solo la foto nueva del esquema.
// Uso: pnpm migrate:create <nombre> [opciones de payload migrate:create]
import { spawnSync } from 'node:child_process'

import { pruneMigrationSnapshots } from './migration-snapshots.ts'

const { status } = spawnSync('payload', ['migrate:create', ...process.argv.slice(2)], {
  env: { ...process.env, NODE_OPTIONS: '--no-deprecation' },
  // Payload pregunta en la terminal cuando no hay cambios en el esquema.
  stdio: 'inherit',
})
if (status !== 0) process.exit(status ?? 1)

for (const file of pruneMigrationSnapshots()) console.log(`Foto anterior borrada: ${file}`)
