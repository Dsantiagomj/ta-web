// El resumen de la cobertura de las pruebas unitarias y de integración, por carpeta, en la
// página de la ejecución de CI (pnpm coverage:report). Lee coverage/coverage-summary.json.
// Solo informa: no hay tope que tumbe nada.
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

type Counts = { covered: number; total: number }
type Entry = { lines: Counts; branches: Counts }
export type CoverageSummary = Record<string, Entry>

const percent = ({ covered, total }: Counts) =>
  total === 0 ? '—' : `${Math.round((covered / total) * 100)} %`

const add = (a: Counts, b: Counts): Counts => ({
  covered: a.covered + b.covered,
  total: a.total + b.total,
})

/** `src/lib/billing/http.ts` es de `src/lib/billing`; `src/blocks/x/y.ts`, de `src/blocks`. */
function folderOf(file: string): string {
  const parts = path.posix.dirname(file).split('/')
  return parts.slice(0, /^src\/(lib|components)\//.test(file) ? 3 : 2).join('/')
}

/** `parts`: los archivos juntados. Si a CI se le pierde uno, el total baja y aquí se ve por qué. */
export function coverageMarkdown(summary: CoverageSummary, root: string, parts: string[]): string {
  const { total, ...files } = summary
  if (!total) throw new Error('El resumen de cobertura no trae el total')

  const folders = new Map<string, Entry>()
  for (const [file, entry] of Object.entries(files)) {
    if (entry.lines.total === 0) continue
    const folder = folderOf(path.relative(root, file).split(path.sep).join('/'))
    const sum = folders.get(folder)
    folders.set(folder, {
      lines: sum ? add(sum.lines, entry.lines) : entry.lines,
      branches: sum ? add(sum.branches, entry.branches) : entry.branches,
    })
  }
  const share = ({ lines }: Entry) => lines.covered / lines.total
  const rows = [...folders]
    .sort(([a, x], [b, y]) => share(x) - share(y) || a.localeCompare(b))
    .map(
      ([folder, { lines, branches }]) =>
        `| \`${folder}\` | ${percent(lines)} | ${percent(branches)} | ${lines.total - lines.covered} |`,
    )

  return [
    `### Cobertura: ${percent(total.lines)} de líneas, ${percent(total.branches)} de ramas`,
    '',
    'De las pruebas unitarias y de integración. Las E2E no cuentan, así que un componente que solo prueban ellas sale bajo. Es informativa: no hay tope.',
    '',
    `Partes: ${parts.map((file) => path.parse(file).name).join(', ')}.`,
    '',
    '<details><summary>Por carpeta, de menos a más cubierta</summary>',
    '',
    '| Carpeta | Líneas | Ramas | Líneas sin cubrir |',
    '|---|---|---|---|',
    ...rows,
    '',
    '</details>',
    '',
  ].join('\n')
}

if (import.meta.main) {
  const summary = JSON.parse(
    readFileSync('coverage/coverage-summary.json', 'utf8'),
  ) as CoverageSummary
  const markdown = coverageMarkdown(summary, process.cwd(), readdirSync('.vitest-reports').sort())
  process.stdout.write(markdown)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
}
