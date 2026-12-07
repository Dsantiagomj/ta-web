// Reproduce el inventario de enlaces de producción para repetirlo tras cada arreglo: rastrea
// el sitemap, y lista (CSV) las filas de «Prerrequisitos» y los nombres de páginas publicadas
// que no llevan a ellas, y los enlaces del sitio que están rotos o pasan por una redirección.
// Solo lee (GET): es un informe, no una puerta, y sale con 0. Lógica en scripts/links-audit/.
// Uso: pnpm links:audit [--base <url>] [--limit <n>] [--out <dir>] [--cache]
// Por defecto https://www.torrentearcano.com y tmp/links-audit/ (fuera de git). Con --cache
// reutiliza el HTML ya bajado en <out>/html.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import {
  classifyTarget,
  createParser,
  extractPage,
  findOffsiteLinks,
  findUnlinked,
  summary,
  toCsv,
  type AuditRow,
  type PageFacts,
} from './links-audit/analyze'
import { fetchPage, pool, readSitemap, resolveTarget } from './links-audit/crawl'

function option(name: string): string | undefined {
  const args = process.argv.slice(2)
  const at = args.indexOf(name)
  return at >= 0 ? args[at + 1] : undefined
}

const base = option('--base') ?? 'https://www.torrentearcano.com'
const out = option('--out') ?? 'tmp/links-audit'
const limit = Number(option('--limit') ?? Infinity)
const cache = process.argv.includes('--cache')
if (Number.isNaN(limit) || limit < 1) {
  console.error('--limit pide un número de páginas mayor que 0.')
  process.exit(1)
}

await mkdir(out, { recursive: true })
const cacheDir = join(out, 'html')
if (!cache) await rm(cacheDir, { recursive: true, force: true })

let sitemap: string[]
try {
  sitemap = await readSitemap(base)
} catch (error) {
  // Un informe, no una puerta: sin sitemap no hay nada que rastrear, y lo dice.
  console.log(`No se pudo leer el sitemap de ${base}: ${(error as Error).message}`)
  process.exit(0)
}
const paths = sitemap.slice(0, limit)
console.log(`Rastreando ${paths.length} de ${sitemap.length} páginas de ${base}…`)

// Cada página se baja, se analiza y se suelta: solo queda lo extraído, no el HTML.
const parse = createParser()
const pages: PageFacts[] = []
let failedPages = 0
await pool(paths, async (path) => {
  const html = await fetchPage(base, path, cache ? cacheDir : undefined)
  if (html === undefined) failedPages++
  else pages.push(extractPage(parse(html), path))
})
pages.sort((a, b) => a.path.localeCompare(b.path))
if (failedPages) console.log(`${failedPages} páginas no se pudieron bajar.`)

const rows: AuditRow[] = findUnlinked(pages)

// Con --limit solo se conocen las rutas rastreadas: lo demás sí está en el sitemap.
const offsite = findOffsiteLinks(pages, new Set(sitemap), base)
const targets = [...new Set(offsite.map((l) => l.target))]
const resolved = new Map<string, ReturnType<typeof classifyTarget>>()
await pool(targets, async (target) => {
  try {
    resolved.set(target, classifyTarget(await resolveTarget(base, target)))
  } catch (error) {
    // Sin respuesta: va al CSV y al resumen como «sin comprobar», no desaparece.
    resolved.set(target, { categoria: 'sin-comprobar', contexto: (error as Error).message })
  }
})
for (const link of offsite) {
  const problem = resolved.get(link.target)
  if (problem) {
    rows.push({
      categoria: problem.categoria,
      pagina: link.page,
      texto: link.text,
      destino: link.href,
      contexto: problem.contexto,
    })
  }
}

const file = join(out, 'enlaces.csv')
await writeFile(file, toCsv(rows))
console.log(summary(rows, pages.length))
console.log(`CSV: ${file}`)
