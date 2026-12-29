// La última versión publicada y los PR mergeados desde ella, para `pnpm changelog` y
// `pnpm review:release`. main solo recibe rebases, así que los commits no llevan el número:
// se cruzan los commits del rango con el último commit de cada PR mergeado (gh).
import { execFileSync } from 'node:child_process'

import {
  lastRelease,
  mainCommits,
  pullRequestsInRange,
  type MergedPullRequest,
  type PullRequest,
} from './changelog-plan.ts'

const LIMIT = 500

function run(command: string, args: string[]): string {
  return execFileSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/**
 * El tag de la última versión. Entre todos y no en la historia de main: cada release sale de su
 * rama, y su tag se queda en ella.
 */
export function lastReleaseTag(): string {
  const tag = lastRelease(run('git', ['tag', '--list', 'v*']).split('\n'))
  if (!tag) throw new Error('No hay ningún tag de release (v1.2.3).')
  return tag
}

export function mergedPullRequests(since: string, until: string): PullRequest[] {
  const range = `${since}..${until}`
  const commits = mainCommits(run('git', ['log', '--reverse', '--format=%H%n%b%x00', range]))
  if (commits.length === 0) return []
  // Desde el más antiguo entre el punto en que se separaron y los commits: uno traído con
  // cherry-pick pudo entrar en main antes. El día entero, por las zonas horarias.
  const base = run('git', ['merge-base', since, until]).trim()
  const dates = run('git', [
    ...['log', '--no-walk', '--ignore-missing', '--format=%ct'],
    ...[base, ...commits],
  ])
  const oldest = Math.min(...dates.trim().split('\n').map(Number))
  const day = new Date(oldest * 1000).toISOString().slice(0, 10)
  const merged = JSON.parse(
    run('gh', [
      // Sin --base main: un PR apilado entra en main con la rama de otro como base.
      ...['pr', 'list', '--state', 'merged', '--search', `merged:>=${day}`],
      ...['--limit', String(LIMIT), '--json', 'number,title,url,mergeCommit'],
    ]),
  ) as MergedPullRequest[]
  if (merged.length >= LIMIT) {
    throw new Error(`Hay ${LIMIT} PR o más desde ${since}: la lista puede llegar recortada.`)
  }
  return pullRequestsInRange(commits, merged)
}
