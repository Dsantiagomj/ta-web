// Corrige los slugs heredados de Squarespace que perdieron una letra: Squarespace borraba la
// «ñ» (y quizá la «ü» y la «ç») en vez de convertirla, así que hay direcciones como
// /la-camarera-doa-claudia. Recorre las colecciones con slug público, compara cada slug con
// su título palabra a palabra y lista los que se explican por una letra perdida, con su forma
// corregida (scripts/slugs/lost-letter-slugs.ts). Los slugs que Torre eligió a mano distintos
// del título se quedan; los sospechosos se listan aparte para revisarlos.
// Uso: pnpm slugs:lost-letters [--apply] [--only <slug,slug>] [--remote] [--production]
// Sin --apply solo informa. Con --apply cambia los publicados sin conflicto (o solo los de
// --only) y la dirección vieja sigue llevando a la página. Contra dev, en seco:
// railway run -s web -e dev -- pnpm slugs:lost-letters --remote
import { getPayload } from 'payload'

import config from '@payload-config'
import { databaseScriptRefusal } from '@/lib/db/script-guard'

import { runPayloadScript } from './payload-script'
import { fixLostLetterSlugs, lostLetterReport } from './slugs/lost-letter-slugs'
import { noticeStalePagesOnExit } from './stale-pages-notice'

const args = process.argv.slice(2)
// Antes de arrancar Payload: un entorno equivocado no llega a conectarse.
const refusal = databaseScriptRefusal(process.env, args, 'corregir los slugs de esa base')
if (refusal) {
  console.error(refusal)
  process.exit(1)
}
noticeStalePagesOnExit()
const apply = args.includes('--apply')
const onlyIndex = args.indexOf('--only')
const only = onlyIndex === -1 ? undefined : (args[onlyIndex + 1] ?? '').split(',').filter(Boolean)
if (only && only.length === 0) {
  console.error(
    'Uso: pnpm slugs:lost-letters [--apply] [--only <slug,slug>] [--remote] [--production]',
  )
  process.exit(1)
}

await runPayloadScript(
  () => getPayload({ config }),
  async (payload) => {
    const result = await fixLostLetterSlugs(payload, { apply, ...(only && { only }) })
    for (const line of lostLetterReport(result, apply)) console.log(line)
  },
  { label: 'La corrección de los slugs con letras perdidas' },
)
