// Escribe la sección `stubs` de src/lib/redirects/legacy-urls.json (backlog B-04): cada esbozo
// vacío de Squarespace va a la página de su logro, queda sin fila (404) mientras esa página
// esté En preparación, o da 410 (stub-map.ts). Lee los datos como los ve un visitante: el mapa
// tiene que valer para lo publicado en el sitio del que se lee.
// Uso: pnpm redirects:stubs [--from <origen> | --database [--remote] [--production]]
//        [--dry-run] [--cutover]
// Sin nada lee de dev, por su API pública y sin credenciales; --from, de otra web que la sirva.
// Producción no la sirve en el host del sitio (src/lib/site/panel-host.ts): --database lee la
// base de DATABASE_URL con el local API, nunca escribe en ella, y pide --remote para una base de
// fuera de esta máquina y --production para la de producción:
// railway run -s web -e production -- pnpm redirects:stubs --database --production --cutover
// Lee cada colección entera o falla sin escribir (read-all-docs.ts). Imprime el informe: qué
// fue adónde y lo que no tiene página. Con --dry-run no escribe nada. Repetirlo cuando Torre
// publique páginas de logro, siempre con --cutover desde el corte (301; sin él, 307).
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { getPayload } from 'payload'
import prettier from 'prettier'

import { databaseScriptRefusal } from '@/lib/db/script-guard'

import { runPayloadScript } from '../payload-script'
import { localPageReader, readAllDocs, restPageReader, type ReadPage } from './read-all-docs'
import { mapStubs, stubReport, stubsSection, type StubData } from './stub-map'
import { LEGACY_STUBS } from './stubs'

const DEFAULT_ORIGIN = 'https://ta-web-dev.up.railway.app'
// pnpm corre los scripts desde la raíz del repo.
const TABLE = path.resolve('src/lib/redirects/legacy-urls.json')
const SECTION = 'stubs'

const args = process.argv.slice(2)
const fromIndex = args.indexOf('--from')
const origin = (fromIndex === -1 ? DEFAULT_ORIGIN : (args[fromIndex + 1] ?? '')).replace(/\/+$/, '')
const fromDatabase = args.includes('--database')
const dryRun = args.includes('--dry-run')
const cutover = args.includes('--cutover')
// --production o --remote sin --database leería dev creyendo leer la base que nombran.
const databaseFlags = args.includes('--production') || args.includes('--remote')
if (
  !/^https?:\/\//.test(origin) ||
  (fromDatabase && fromIndex !== -1) ||
  (databaseFlags && !fromDatabase)
) {
  console.error(
    'Uso: pnpm redirects:stubs [--from <origen> | --database [--remote] [--production]] [--dry-run] [--cutover]',
  )
  process.exit(1)
}
const refusal = fromDatabase
  ? databaseScriptRefusal(process.env, args, 'leer las páginas de esa base')
  : null
if (refusal) {
  console.error(refusal)
  process.exit(1)
}

type Section = {
  description: string
  permanent?: boolean
  moved?: Record<string, string>
  gone?: string[]
}

/** Lee los datos, hace el mapa, imprime el informe y escribe la sección. */
async function build(source: string, reader: (collection: string, fields: string[]) => ReadPage) {
  const readAll = (collection: string, fields: string[]) =>
    readAllDocs(collection, reader(collection, fields))
  const [achievements, quests, pages, guides, groups, dofus, checklists] = await Promise.all([
    readAll('achievements', ['dofusId', 'name', 'quests']),
    readAll('quests', ['name', 'achievement']),
    readAll('achievement-pages', ['slug', 'state', 'achievement']),
    readAll('quest-guides', ['slug']),
    readAll('achievement-groups', ['slug']),
    readAll('dofus-guides', ['slug', 'state']),
    readAll('checklists', ['slug', 'state']),
  ])
  // Una base recién creada está «completa» con cero documentos, y daría un 410 a cada esbozo.
  if (!achievements.length || !quests.length || !pages.length) {
    throw new Error(`${source} no tiene logros, misiones o páginas de logro: no se hace el mapa`)
  }

  const published = (doc: Record<string, unknown>) => doc.state === 'published'
  const data: StubData = {
    achievements: achievements as StubData['achievements'],
    quests: quests as StubData['quests'],
    pages: pages as StubData['pages'],
    documents: [
      // Un visitante no recibe borradores: cada guía que llega se ve.
      ...guides.map((d) => ({ slug: String(d.slug), collection: 'quest-guides', page: true })),
      ...pages.map((d) => ({
        slug: String(d.slug),
        collection: 'achievement-pages',
        page: published(d),
      })),
      // Un metalogro es un panel de /metalogros: su slug no es una página.
      ...groups.map((d) => ({
        slug: String(d.slug),
        collection: 'achievement-groups',
        page: false,
      })),
      ...dofus.map((d) => ({
        slug: String(d.slug),
        collection: 'dofus-guides',
        page: published(d),
      })),
      ...checklists.map((d) => ({
        slug: String(d.slug),
        collection: 'checklists',
        page: published(d),
      })),
    ],
  }

  const table = JSON.parse(readFileSync(TABLE, 'utf8')) as Record<string, Section>
  const taken = new Set(
    Object.entries(table)
      .filter(([name]) => name !== SECTION)
      .flatMap(([, section]) => [...Object.keys(section.moved ?? {}), ...(section.gone ?? [])]),
  )

  const outcomes = mapStubs(LEGACY_STUBS, data, { taken })
  console.log(`Datos de ${source}\n`)
  console.log(stubReport(outcomes))

  if (dryRun) {
    console.log('\n--dry-run: no se escribe nada.')
    return
  }
  table[SECTION] = {
    description: table[SECTION]?.description ?? '',
    ...stubsSection(outcomes, { cutover }),
  }
  const json = await prettier.format(JSON.stringify(table), { filepath: TABLE })
  writeFileSync(TABLE, json)
  console.log(`\nEscrito: ${path.relative(process.cwd(), TABLE)}`)
}

const label = 'El mapa de los esbozos'
if (fromDatabase) {
  await runPayloadScript(
    // La configuración se carga solo aquí: leer de una web no pide base ni secretos.
    async () => getPayload({ config: (await import('@payload-config')).default }),
    (payload) =>
      build(
        `la base (${process.env.RAILWAY_ENVIRONMENT_NAME?.trim() || 'local'})`,
        (name, fields) => localPageReader(payload, name, fields),
      ),
    { label },
  )
} else {
  try {
    await build(origin, (name, fields) => restPageReader(origin, name, fields))
  } catch (error) {
    console.error(`${label} falló:`, error)
    process.exit(1)
  }
}
