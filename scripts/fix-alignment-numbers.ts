// Vuelve a numerar las misiones de alineamiento como en /metalogro-alineamiento de Squarespace:
// en cada página de grado, «Brakmar:» y «Bonta:» pasan a título y sus diez misiones a una lista
// numerada con su número de entonces (scripts/alignment/quest-numbers.ts).
// Uso: pnpm alignment:numbers [--apply] [--remote] [--production]
// Sin --apply solo informa. El Postgres de Railway solo se alcanza por la red privada, así que
// se corre dentro del servicio web: railway ssh -s web -e dev, y allí, en seco,
// pnpm alignment:numbers --remote
import { getPayload } from 'payload'

import config from '@payload-config'
import { databaseScriptRefusal } from '@/lib/db/script-guard'

import { alignmentNumbersReport, fixAlignmentNumbers } from './alignment/quest-numbers'
import { runPayloadScript } from './payload-script'
import { noticeStalePagesOnExit } from './stale-pages-notice'

const args = process.argv.slice(2)
// Antes de arrancar Payload: un entorno equivocado no llega a conectarse.
const refusal = databaseScriptRefusal(process.env, args, 'numerar las misiones de esa base')
if (refusal) {
  console.error(refusal)
  process.exit(1)
}
noticeStalePagesOnExit()
const apply = args.includes('--apply')

await runPayloadScript(
  () => getPayload({ config }),
  async (payload) => {
    const result = await fixAlignmentNumbers(payload, { apply })
    for (const line of alignmentNumbersReport(result, apply)) console.log(line)
  },
  { label: 'La numeración de las misiones de alineamiento' },
)
