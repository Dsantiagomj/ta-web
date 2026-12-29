// La puerta de release.yml: node scripts/ci/release-gate.ts <commit>. Sale con error si ese commit
// de la rama del release no se puede llevar a producción. Se puede lanzar en local antes del release; necesita
// `gh` con sesión.
//
// Un commit que solo toca documentación o novedades corre en main un CI reducido
// (scripts/ci/ci-scope.ts), así que Pruebas en verde ya no quiere decir que corrió todo. Pide dos
// cosas:
// 1. Pruebas en verde en el commit.
// 2. «Pruebas completas» en verde en él o en uno anterior, y que desde ese no cambie nada más que
//    documentación y novedades.
import { execFileSync } from 'node:child_process'

import { ciScope } from './ci-scope.ts'

/** El job que exige la protección de main y el que solo sale si corrió todo (ci.yml). */
export const TESTS_CHECK = 'Pruebas'
export const FULL_CHECK = 'Pruebas completas'

export interface GateInput {
  /** El commit del release y los anteriores, del más nuevo al más viejo. */
  history: string[]
  /** El resultado del check en el commit, su estado si no ha acabado, o «ninguna». */
  check: (sha: string, name: string) => string
  /** Los archivos que cambian entre ese commit y el del release. */
  filesSince: (base: string) => string[]
}

const isLight = (file: string) => ['docs', 'news'].includes(ciScope([file]))

export function releaseGate({ history, check, filesSince }: GateInput): {
  ok: boolean
  message: string
} {
  const head = history[0]
  if (!head) return { ok: false, message: 'No hay ningún commit que comprobar.' }
  const tests = check(head, TESTS_CHECK)
  if (tests !== 'success') {
    return {
      ok: false,
      message: `${TESTS_CHECK} no está en verde en ${head} (resultado: ${tests}).`,
    }
  }

  const base = history.find((sha) => check(sha, FULL_CHECK) === 'success')
  if (!base) {
    return {
      ok: false,
      message: `Ninguno de los últimos ${history.length} commits tiene «${FULL_CHECK}» en verde.`,
    }
  }
  const code = filesSince(base).filter((file) => !isLight(file))
  if (code.length === 0) {
    return {
      ok: true,
      message:
        base === head
          ? `${FULL_CHECK} en verde en ${head}.`
          : `${TESTS_CHECK} en verde en ${head}, y ${FULL_CHECK} en ${base}: desde ahí solo cambian documentación y novedades.`,
    }
  }

  const shown = code.slice(0, 10).join(', ')
  const more = code.length > 10 ? ` y ${code.length - 10} más` : ''
  // Lo que dijo el CI de los commits que faltan: si sigue corriendo, basta con esperarlo.
  const results = history
    .slice(1, history.indexOf(base))
    .map((sha) => ({ sha, result: check(sha, TESTS_CHECK) }))
    .filter(({ result }) => result !== 'success' && result !== 'ninguna')
    .map(({ sha, result }) => `${sha} (${result})`)
  const pending = results.length > 0 ? ` ${TESTS_CHECK} sin verde en ${results.join(', ')}.` : ''
  return {
    ok: false,
    message: `Hay código que no pasó el CI completo desde ${base}: ${shown}${more}.${pending} Espera a que acabe o vuelve a lanzarlo.`,
  }
}

if (import.meta.main) {
  const commit = process.argv[2]?.trim()
  if (!commit) {
    console.error('Uso: node scripts/ci/release-gate.ts <commit>')
    process.exit(1)
  }
  const run = (command: string, args: string[]) => execFileSync(command, args, { encoding: 'utf8' })
  // Con un clon parcial (fetch-depth 50 en release.yml) sale lo que haya.
  const history = run('git', ['rev-list', '-n', '50', '--end-of-options', commit])
    .split('\n')
    .filter(Boolean)
  const repo =
    process.env.GITHUB_REPOSITORY ??
    run('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']).trim()

  const result = releaseGate({
    history,
    // La última ejecución: una repetida sustituye a la anterior.
    check: (sha, name) =>
      run('gh', [
        'api',
        '--method',
        'GET',
        `repos/${repo}/commits/${sha}/check-runs`,
        '-f',
        `check_name=${name}`,
        '-f',
        'filter=latest',
        '--jq',
        '.check_runs | sort_by(.started_at) | last | if . == null then "ninguna" else (.conclusion // .status) end',
      ]).trim(),
    filesSince: (base) =>
      run('git', ['diff', '--name-only', '--no-renames', '-z', base, history[0]])
        .split('\0')
        .filter(Boolean),
  })
  if (!result.ok) {
    console.error(
      process.env.GITHUB_ACTIONS === 'true'
        ? `::error title=Release::${result.message}`
        : result.message,
    )
    process.exit(1)
  }
  console.log(result.message)
}
