// Importa guías de misiones de Squarespace como borradores en quest-guides.
// Uso: pnpm import:guides <carpeta de la migración> [slug…] [--apply] [--remote] [--production]
// La carpeta es la del inventario (raw/pages/<slug>.html y out/quest_matches.csv). Sin
// slugs importa las cinco de GUIDE_SLUGS. Sin --apply solo cuenta lo que haría: no escribe,
// no baja ni sube nada. Escribe en la base de DATABASE_URL (vacía: la de pnpm db:dev) y sube
// las imágenes adonde apunte el almacenamiento (disco o R2); contra una base remota pide
// --remote, y en producción --production. Corre con `payload run`, como
// scripts/refresh-game-data.ts.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload } from 'payload'

import config from '@payload-config'
import { databaseScriptRefusal } from '@/lib/db/script-guard'

import { loadQuestGuides } from './load-quest-guides'
import { releaseDom } from './squarespace/dom'
import { createImageFetcher } from './squarespace/fetch-image'
import { parsePage } from './squarespace/parse-page'
import { parseQuestMatches } from './squarespace/quest-matches'
import { GUIDE_SLUGS, toQuestGuide } from './squarespace/to-quest-guide'
import { noticeStalePagesOnExit } from '../stale-pages-notice'

const started = Date.now()
const seconds = () => ((Date.now() - started) / 1000).toFixed(1)

const args = process.argv.slice(2)
const [sourceDir, ...requested] = args.filter((arg) => !arg.startsWith('--'))
if (!sourceDir) {
  console.error(
    'Uso: pnpm import:guides <carpeta de la migración> [slug…] [--apply] [--remote] [--production]',
  )
  process.exit(1)
}
// Antes de arrancar Payload: un entorno equivocado no llega a conectarse.
const refusal = databaseScriptRefusal(process.env, args, 'importar las guías de misiones')
if (refusal) {
  console.error(refusal)
  process.exit(1)
}
noticeStalePagesOnExit()
const apply = args.includes('--apply')
const slugs = requested.length ? requested : [...GUIDE_SLUGS]

const payload = await getPayload({ config })
try {
  const matches = parseQuestMatches(
    await readFile(path.join(sourceDir, 'out', 'quest_matches.csv'), 'utf8'),
  )
  const guides = []
  for (const slug of slugs) {
    const html = await readFile(path.join(sourceDir, 'raw', 'pages', `${slug}.html`), 'utf8')
    const match = matches.get(slug)
    // Un cruce ambiguo no se enlaza: lo decide Torre en el panel.
    const converted = toQuestGuide(parsePage(html), {
      slug,
      questDofusIds: match && !match.ambiguous ? match.questIds : [],
    })
    if (match?.ambiguous) converted.oddities.push('Cruce ambiguo con DofusDB, sin enlazar')
    guides.push(converted)
    // La guía convertida ya es texto: se suelta el DOM de la página antes de leer otra.
    await releaseDom()
  }
  console.log(`Leídas ${guides.length} páginas (${seconds()} s). Cargando…`)

  const result = await loadQuestGuides(payload, guides, {
    fetchImage: createImageFetcher(),
    log: (message) => console.log(message),
    dryRun: !apply,
  })

  for (const [slug, oddities] of Object.entries(result.oddities)) {
    for (const oddity of oddities) console.log(`Rareza en ${slug}: ${oddity}`)
  }
  const { guides: g, media: m } = result
  const [created, updated, uploaded] = apply
    ? ['creadas', 'actualizadas', 'subidas']
    : ['por crear', 'por actualizar', 'por subir']
  console.log(
    `${apply ? 'Listo' : 'En seco (sin --apply), listo'} en ${seconds()} s: ${g.created} guías ` +
      `${created}, ${g.updated} ${updated}, ${g.unchanged} sin cambios, ${g.skipped} saltadas; ` +
      `${m.created} imágenes ${uploaded}, ${m.reused} reutilizadas; ` +
      `${result.kept.length} campos cambiados en el panel se quedan como los dejó Torre.`,
  )
  await payload.destroy()
} catch (error) {
  console.error('La importación de guías falló:', error)
  await payload.destroy()
  // `payload run` sale con 0 cuando el script termina sin lanzar: el fallo se marca aquí.
  process.exit(1)
}
