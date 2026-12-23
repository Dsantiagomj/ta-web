// Los PR mergeados entre un tag de release y un commit de main, para `pnpm changelog` y
// `pnpm review:release`. main solo recibe rebases, así que los commits no llevan el número:
// se cruzan los commits del rango con el último commit de cada PR mergeado (gh).
import { execFileSync } from 'node:child_process'

import { pullRequestsInRange, type MergedPullRequest, type PullRequest } from './changelog-plan.ts'

const LIMIT = 500

function run(command: string, args: string[]): string {
  return execFileSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

export function mergedPullRequests(since: string, until: string): PullRequest[] {
  const commits = run('git', ['rev-list', '--reverse', `${since}..${until}`])
    .split('\n')
    .filter(Boolean)
  if (commits.length === 0) return []
  // Nada del rango se mergeó antes del commit del tag. El día entero, por las zonas horarias.
  const day = new Date(run('git', ['log', '-1', '--format=%cI', since]).trim())
    .toISOString()
    .slice(0, 10)
  const merged = JSON.parse(
    run('gh', [
      ...['pr', 'list', '--state', 'merged', '--base', 'main', '--search', `merged:>=${day}`],
      ...['--limit', String(LIMIT), '--json', 'number,title,url,mergeCommit'],
    ]),
  ) as MergedPullRequest[]
  if (merged.length >= LIMIT) {
    throw new Error(`Hay ${LIMIT} PR o más desde ${since}: la lista puede llegar recortada.`)
  }
  return pullRequestsInRange(commits, merged)
}
