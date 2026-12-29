// Siembra las guías, el logro, las guías de Dofus, las checklists, las páginas, el Almanax y una redirección de prueba (tests/e2e/seed/) en la base de las E2E o de
// Lighthouse CI, después de `pnpm migrate`. Corre con `payload run`; se niega con una base
// que no sea de esta máquina. Repetirlo no duplica nada.
import { rmSync } from 'node:fs'
import { getPayload } from 'payload'

import config from '@payload-config'
import { isLocalDatabaseUrl, resolveDatabaseUrl } from '@/lib/db/database-url'
import { staleTestMediaDir } from '@/lib/media/static-dir'

import { seedAchievements } from '../tests/e2e/seed/achievements'
import { seedAlmanax } from '../tests/e2e/seed/almanax'
import { seedChecklistCards } from '../tests/e2e/seed/checklist-cards'
import { seedChecklistPages } from '../tests/e2e/seed/checklists'
import { seedChecklistIndex } from '../tests/e2e/seed/checklists-index'
import { seedDofusGuides } from '../tests/e2e/seed/dofus-guides'
import { seedGuides } from '../tests/e2e/seed/guides'
import { seedPagesData } from '../tests/e2e/seed/pages'
import { seedRedirects } from '../tests/e2e/seed/redirects'

const databaseUrl = resolveDatabaseUrl(process.env)
if (!isLocalDatabaseUrl(databaseUrl)) {
  console.error('La siembra de pruebas solo escribe en una base local; DATABASE_URL apunta a otra.')
  process.exit(1)
}

const payload = await getPayload({ config })
try {
  // Una base recién vaciada no tiene archivos: lo que quede en su carpeta es de otra ejecución
  // y haría que Payload renombrara cada subida (y, acumulado, que chocaran dos subidas).
  const { totalDocs } = await payload.count({ collection: 'media' })
  const stale = staleTestMediaDir(process.env, totalDocs)
  if (stale) rmSync(stale, { recursive: true, force: true })
  await seedGuides(payload)
  await seedAchievements(payload)
  await seedDofusGuides(payload)
  await seedChecklistPages(payload)
  await seedChecklistIndex(payload)
  await seedChecklistCards(payload)
  await seedPagesData(payload)
  await seedRedirects(payload)
  await seedAlmanax(payload)
  console.log('Guías, logro, guías de Dofus, checklists, páginas y Almanax de prueba sembrados.')
} finally {
  await payload.destroy()
}
process.exit(0)
