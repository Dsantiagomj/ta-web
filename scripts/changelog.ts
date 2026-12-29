// pnpm changelog [<versión>]: pone al día CHANGELOG.md al preparar un release. Ningún PR
// normal toca ese archivo, así que dos PR nunca chocan en él.
//
// - Sin argumentos: añade a «Sin publicar» los PR mergeados desde el último release que lleva la
//   rama y el archivo todavía no nombra, con su título como borrador.
// - Con una versión (1.27.0), solo en su rama (release/v1.27.0): hace lo mismo y «Sin publicar»
//   pasa a ser esa versión. También
//   pasa a esa versión las novedades aprobadas de los lectores (src/lib/news/news.json) y dice
//   si falta algo en ellas.
// - --notes <versión>: escribe la sección de esa versión en la salida estándar, para
//   release.yml. Solo lee el archivo, así que corre sin instalar dependencias.
//
// Se puede repetir: lo que ya está no cambia.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import {
  addPullRequests,
  cutVersion,
  parseChangelogArgs,
  sectionBody,
  UNRELEASED,
  type ChangelogArgs,
} from './changelog-plan.ts'
import { lastReleaseTag, mergedPullRequests } from './changelog-prs.ts'
import { cutNews, newsWarnings } from './news-plan.ts'

const FILE = path.join(import.meta.dirname, '..', 'CHANGELOG.md')
const NEWS_FILE = path.join(import.meta.dirname, '..', 'src/lib/news/news.json')

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** La fecha de hoy en Colombia, como las de las versiones anteriores. */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format()

let args: ChangelogArgs
try {
  args = parseChangelogArgs(process.argv.slice(2))
} catch (error) {
  console.error((error as Error).message)
  process.exit(2)
}

const before = readFileSync(FILE, 'utf8')

if (args.mode === 'notes') {
  const body = sectionBody(before, `v${args.version}`)
  if (!body) {
    console.error(`CHANGELOG.md no tiene la sección v${args.version}.`)
    process.exit(1)
  }
  console.log(body)
  process.exit(0)
}

git('fetch', 'origin', 'main', '--tags')
const lastTag = lastReleaseTag()

if (args.mode === 'cut' && git('tag', '--list', `v${args.version}`)) {
  console.error(`v${args.version} ya se publicó: su sección no se toca.`)
  process.exit(1)
}

// Cada release sale de su rama (docs/agents/deploys.md): aquí se escribe lo que lleva ella.
const branch = git('branch', '--show-current')
if (args.mode === 'cut' && branch !== `release/v${args.version}`) {
  console.error(
    `v${args.version} se prepara en la rama release/v${args.version}, no en ${branch || 'un commit suelto'}.`,
  )
  process.exit(1)
}

let after = addPullRequests(before, UNRELEASED, mergedPullRequests(lastTag, 'HEAD'))
if (args.mode === 'cut') after = cutVersion(after, args.version, today())

if (after === before) {
  console.log(`CHANGELOG.md ya está al día (desde ${lastTag}).`)
} else {
  writeFileSync(FILE, after)
  console.log('CHANGELOG.md actualizado. Repasa las líneas nuevas: salen del título de cada PR.')
}

if (args.mode === 'cut') {
  const version = `v${args.version}`
  const news = cutNews(JSON.parse(readFileSync(NEWS_FILE, 'utf8')), version, today())
  // Se carga aquí: --notes corre en CI sin instalar dependencias.
  const prettier = await import('prettier')
  const config = await prettier.resolveConfig(NEWS_FILE)
  const text = await prettier.format(JSON.stringify(news), { ...config, filepath: NEWS_FILE })
  if (text !== readFileSync(NEWS_FILE, 'utf8')) {
    writeFileSync(NEWS_FILE, text)
    console.log(`src/lib/news/news.json actualizado: las novedades de ${version}.`)
  }
  for (const warning of newsWarnings(news, version)) console.warn(`Aviso: ${warning}`)
}
