import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({ repo: '', gh: vi.fn<(args: string[]) => string>() }))

// git corre de verdad en un repo de prueba; gh, no.
vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>()
  const execFileSync = (command: string, args: string[], options: object) =>
    command === 'gh'
      ? fake.gh(args)
      : actual.execFileSync(command, args, { ...options, cwd: fake.repo })
  return { ...actual, execFileSync, default: { ...actual, execFileSync } }
})

const { execFileSync } = await import('node:child_process')
const { mergedPullRequests } = await import('../../scripts/changelog-prs.ts')

function git(args: string[], day = '2026-12-20') {
  const date = `${day}T12:00:00Z`
  const config = ['-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.com']
  return execFileSync('git', [...config, '-c', 'commit.gpgsign=false', ...args], {
    encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
  }).trim()
}

function commit(message: string, day: string) {
  git(['commit', '--allow-empty', '-m', message], day)
  return git(['rev-parse', 'HEAD'])
}

beforeEach(() => {
  fake.repo = mkdtempSync(join(tmpdir(), 'changelog-prs-'))
  git(['init', '-q', '-b', 'main'])
})

afterEach(() => {
  rmSync(fake.repo, { recursive: true, force: true })
  fake.gh.mockReset()
})

describe('mergedPullRequests', () => {
  it('busca desde el día del commit de main más antiguo, aunque sea anterior al último release', () => {
    commit('chore: inicio', '2026-12-10')
    git(['branch', 'release'])
    const original = commit('fix: urgente', '2026-12-12')
    git(['checkout', '-q', 'release'])
    commit('docs(changelog): v1.0.0', '2026-12-20')
    git(['tag', 'v1.0.0'])
    git(['cherry-pick', '--allow-empty', '-x', original], '2026-12-21')
    const found = { number: 7, title: 'fix: urgente', url: 'https://example.com/7' }
    fake.gh.mockReturnValue(JSON.stringify([{ ...found, mergeCommit: { oid: original } }]))

    expect(mergedPullRequests('v1.0.0', 'release')).toEqual([found])
    expect(fake.gh.mock.calls[0]![0]).toContain('merged:>=2026-12-12')
  })

  it('un commit que ya no está en el repo no la para', () => {
    commit('chore: inicio', '2026-12-10')
    git(['tag', 'v1.0.0'])
    commit(`fix: otro\n\n(cherry picked from commit ${'a'.repeat(40)})`, '2026-12-21')
    fake.gh.mockReturnValue('[]')

    expect(mergedPullRequests('v1.0.0', 'main')).toEqual([])
    expect(fake.gh.mock.calls[0]![0]).toContain('merged:>=2026-12-10')
  })
})
