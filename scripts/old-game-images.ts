// Borra de Media los iconos del juego que vinieron de DofusDB y ya no usa nada
// (src/lib/dofusdb/old-game-images.ts), con sus archivos del almacenamiento. NO SE PUEDE DESHACER:
// antes hace falta una copia de la base y del almacenamiento, y que no haya un refresco de los
// datos en marcha. Cada uno espera a que el que lo sustituye lleve 30 días en Media.
// Uso: pnpm media:old-icons [--apply] [--remote] [--production]
// Sin --apply solo cuenta lo que borraría. Escribe en la base de DATABASE_URL (vacía: la de
// pnpm db:dev); contra una base remota pide --remote, y en producción --production.
import { getPayload } from 'payload'

import config from '@payload-config'
import { databaseScriptRefusal } from '@/lib/db/script-guard'
import { deleteOldGameImages, findOldGameImages } from '@/lib/dofusdb/old-game-images'
import { readS3Settings } from '@/lib/media/storage'

import { runPayloadScript } from './payload-script'
import { noticeStalePagesOnExit } from './stale-pages-notice'

const args = process.argv.slice(2)
// Antes de arrancar Payload: un entorno equivocado no llega a conectarse.
const refusal = databaseScriptRefusal(process.env, args, 'borrar los iconos antiguos')
if (refusal) {
  console.error(refusal)
  process.exit(1)
}
// Con una base local, las variables S3_* borrarían los archivos de un almacenamiento de verdad.
if (readS3Settings(process.env) && !args.includes('--remote') && !args.includes('--production')) {
  console.error(
    'Los archivos están en un almacenamiento remoto: repite con --remote si es el que quieres.',
  )
  process.exit(1)
}
// Y al revés: sin ellas, una base remota perdería las filas y sus archivos se quedarían huérfanos.
if (
  !readS3Settings(process.env) &&
  databaseScriptRefusal(process.env, [], 'borrar los iconos antiguos')
) {
  console.error('La base es remota y faltan las variables S3_* de su almacenamiento de archivos.')
  process.exit(1)
}
noticeStalePagesOnExit()

await runPayloadScript(
  () => getPayload({ config }),
  async (payload) => {
    const images = await findOldGameImages(payload)
    console.log(
      `Iconos que vinieron de DofusDB: ${images.ready.length} se pueden borrar, ` +
        `${images.waiting} sin uso esperan 30 días y ${images.used} siguen en uso.`,
    )
    if (!args.includes('--apply')) return
    const { deleted, kept } = await deleteOldGameImages(payload, images.ready, console.log)
    console.log(`${deleted} borrados, ${kept} se quedan.`)
  },
  { label: 'El borrado de los iconos antiguos' },
)
