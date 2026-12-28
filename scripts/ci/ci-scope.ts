// Qué jobs de CI (.github/workflows/ci.yml) corre un cambio, según los archivos que toca.
// El job `changes` pasa por la entrada estándar los archivos del diff del PR, uno por
// línea, y este script escribe `scope` y `jobs` (JSON) en GITHUB_OUTPUT. Con
// CI_SCOPE_FULL=1 lo corre todo sin mirar la entrada. En un push a main, `--main <commit
// anterior al push>` saca los archivos de git (mainScope).
//
// Cuatro niveles; gana el más alto de los archivos tocados:
// - docs: documentación. Lint, formato (Prettier también revisa el Markdown) y las unitarias, que
//   leen algunos documentos.
// - news: los textos de /novedades, que salen con el changelog de cada release. Compila el sitio
//   y prueba esa página, sin integración, el resto de las E2E ni presupuestos.
// - offline: lo que no entra en el build ni en los servidores de las E2E y de Lighthouse
//   (importadores, hooks, pruebas unitarias y de integración). Sin build,
//   E2E ni presupuestos.
// - full: todo lo demás, incluido lo que no se reconoce. Ante la duda, todo.
// news y offline juntos son full: ninguno corre todo lo que pide el otro.
// La auditoría corre en todos: un aviso crítico nuevo bloquea todos los PR.
//
// El diff va con --no-renames: un archivo movido debe salir con su origen y su destino.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'

export type CiScope = 'docs' | 'news' | 'offline' | 'full'

const DOCS: RegExp[] = [
  /^docs\//,
  /^openwiki\//,
  // Markdown de cualquier sitio salvo de lo que compila Next (src/ y public/).
  /^(?!src\/|public\/).*\.md$/,
]

// Solo los textos: una captura nueva o un cambio en la página lo corre todo.
const NEWS = 'src/lib/news/news.json'

// Nada de aquí lo importa src/, ni scripts/seed-e2e.ts, ni scripts/lhci.ts, ni los
// servidores de tests/e2e/app-server.ts. Un script nuevo de scripts/ cae en full hasta
// que se añada aquí.
const OFFLINE: RegExp[] = [
  /^scripts\/import\//,
  /^scripts\/hooks\//,
  /^scripts\/redirects\//,
  /^scripts\/links-audit\//,
  /^scripts\/(review-release|review-release-plan|changelog|changelog-plan|changelog-prs|news-plan|seed-site-copy|refresh-game-data|dungeon-notes|links-audit|payload-script|media-sizes|old-game-images|zone-backgrounds|create-migration|migration-snapshots|stale-pages-notice)\.ts$/,
  /^scripts\/build-[\w-]+\.ts$/,
  /^tests\/(unit|integration)\//,
  // Salvo los fondos de zona, que siembran las E2E y Lighthouse (tests/e2e/seed/).
  /^tests\/fixtures\/(?!zones\/)/,
  /^vitest(\.integration)?\.config\.mts$/,
  /^vitest\.coverage\.mts$/,
  /^(eslint\.config\.mjs|lefthook\.yml|\.gga|\.prettierrc\.json|\.prettierignore)$/,
  /^(\.mcp\.json|skills-lock\.json|renovate\.json|\.env\.example)$/,
  /^\.claude\//,
  /^\.railway\//,
]

const RANK: Record<CiScope, number> = { docs: 0, news: 1, offline: 2, full: 3 }

function fileScope(file: string): CiScope {
  if (DOCS.some((pattern) => pattern.test(file))) return 'docs'
  if (file === NEWS) return 'news'
  if (OFFLINE.some((pattern) => pattern.test(file))) return 'offline'
  return 'full'
}

export function ciScope(files: string[]): CiScope {
  const paths = files.map((file) => file.trim()).filter(Boolean)
  // Sin diff (o sin poder calcularlo) no se sabe qué cambia: todo.
  if (paths.length === 0) return 'full'
  const scopes = new Set(paths.map(fileScope))
  if (scopes.has('news') && scopes.has('offline')) return 'full'
  return [...scopes].reduce((a, b) => (RANK[b] > RANK[a] ? b : a))
}

const isLight = (scope: CiScope) => scope === 'docs' || scope === 'news'

/**
 * El alcance de un push a main: el CI reducido si solo trae documentación o novedades; si no,
 * todo. No hay nivel offline: el release pide el CI completo del último commit con código
 * (scripts/ci/release-gate.ts).
 *
 * `history` son los archivos de cada commit de main, del último hacia atrás. Los ligeros se suman
 * hasta el primero con código: así un verde en el último commit cuenta por todos ellos, también
 * por unas novedades que fallaron en un push anterior.
 */
export function mainScope(pushed: string[], history: Iterable<string[]>): CiScope {
  if (!isLight(ciScope(pushed))) return 'full'
  const files = [...pushed]
  for (const commit of history) {
    if (commit.length === 0) continue
    if (!isLight(ciScope(commit))) break
    files.push(...commit)
  }
  return ciScope(files)
}

const JOBS: Record<CiScope, string[]> = {
  docs: ['install', 'lint', 'unit', 'audit'],
  // Las E2E, solo tests/e2e/novedades.spec.ts (ci.yml).
  news: ['install', 'lint', 'typecheck', 'unit', 'build', 'e2e', 'audit'],
  offline: ['install', 'lint', 'typecheck', 'unit', 'integration', 'audit'],
  full: [
    'install',
    'lint',
    'typecheck',
    'unit',
    'integration',
    'build',
    'e2e',
    'lighthouse',
    'audit',
  ],
}

export function jobsFor(scope: CiScope): string[] {
  return JOBS[scope]
}

const changedFiles = (from: string, to: string) =>
  execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', from, to, '--'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .split('\0')
    .filter(Boolean)

/** Los archivos de cada commit desde HEAD hacia atrás, hasta donde llegue el clon. */
function* mainHistory(): Generator<string[]> {
  for (let back = 0; ; back++) {
    try {
      yield changedFiles(`HEAD~${back + 1}`, `HEAD~${back}`)
    } catch {
      return
    }
  }
}

function pushScope(before: string): CiScope {
  try {
    return mainScope(changedFiles(before, 'HEAD'), mainHistory())
  } catch {
    // Sin el commit anterior (historia reescrita, clon corto) no se sabe qué trae: todo.
    return 'full'
  }
}

function currentScope(): CiScope {
  if (process.env.CI_SCOPE_FULL === '1') return 'full'
  if (process.argv[2] === '--main') return pushScope(process.argv[3] ?? '')
  return ciScope(readFileSync(0, 'utf8').split('\n'))
}

if (import.meta.main) {
  const scope = currentScope()
  const output = `scope=${scope}\njobs=${JSON.stringify(jobsFor(scope))}\n`
  process.stdout.write(output)
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, output)
  } else if (process.env.GITHUB_ACTIONS === 'true') {
    // Sin salidas, los jobs leerían un `jobs` vacío: mejor fallar aquí.
    console.error('ci-scope: falta GITHUB_OUTPUT; no se puede pasar el alcance a los jobs.')
    process.exit(1)
  }
}
