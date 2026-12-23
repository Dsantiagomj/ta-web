// Pone en los pasos de la checklist de progresión las almas del Dofus Ocre que se capturan en
// cada uno («Almas para el Ocre»), de scripts/import/checklists/progression-captures.ts. Un paso
// que ya las tiene no se toca. Si un paso no dice lo que se espera, falta un monstruo o la
// checklist tiene un borrador sin publicar, no escribe nada.
// Uso: pnpm import:checklist-captures [--apply] [--remote] [--production]
// Sin --apply solo cuenta y avisa. Escribe en la base de DATABASE_URL (vacía: la de pnpm db:dev);
// contra una base remota pide --remote, y en producción --production.
import { getPayload } from 'payload'

import config from '@payload-config'
import { databaseScriptRefusal } from '@/lib/db/script-guard'

import { loadCaptures } from './checklists/load-captures'

const args = process.argv.slice(2)
// Antes de arrancar Payload: un entorno equivocado no llega a conectarse.
const refusal = databaseScriptRefusal(process.env, args, 'poner las almas de la checklist')
if (refusal) {
  console.error(refusal)
  process.exit(1)
}

const payload = await getPayload({ config })
try {
  const apply = args.includes('--apply')
  const { filled, kept, problems } = await loadCaptures(payload, { apply })
  for (const problem of problems) console.error(problem)
  if (problems.length) console.error('No se escribió nada.')
  else
    console.log(
      `${apply ? 'Hecho' : 'En seco (sin --apply)'}: ${filled.length} pasos ` +
        `${apply ? 'rellenados' : 'por rellenar'} (${filled.join(', ') || 'ninguno'}); ` +
        `con almas ya puestas, sin tocar: ${kept.join(', ') || 'ninguno'}.`,
    )
  await payload.destroy()
  if (problems.length) process.exit(1)
} catch (error) {
  console.error('No se pudieron poner las almas:', error)
  await payload.destroy()
  process.exit(1)
}
