// Los PR mergeados entre un tag de release y un commit de main, para `pnpm changelog` y
// `pnpm review:release`. main solo recibe rebases, así que los commits no llevan el número:
// se cruzan los commits del rango con el último commit de cada PR mergeado (gh).
import { execFileSync } from 'node:child_process'

import type { PullRequest } from './changelog-plan.ts'

const LIMIT = 500

function run(command: string, args: string[]): string {
  return execFileSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/** En el orden en que entraron en main. */
export function mergedPullRequests(since: string, until: string): PullRequest[] {
  const commits = run('git', ['rev-list', '--reverse', `${since}..${until}`])
    .split('\n')
    .filter(Boolean)
  if (commits.length === 0) return []
  const fields = 'number,title,url,mergeCommit'
  const merged = JSON.parse(
    run('gh', [
      ...['pr', 'list', '--state', 'merged', '--base', 'main'],
      ...['--limit', String(LIMIT), '--json', fields],
    ]),
  ) as (PullRequest & { mergeCommit: { oid: string } | null })[]
  const byCommit = new Map(merged.map((pr) => [pr.mergeCommit?.oid, pr]))
  return commits.flatMap((commit) => {
    const pr = byCommit.get(commit)
    return pr ? [{ number: pr.number, title: pr.title, url: pr.url }] : []
  })
}
