import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { ciScope, jobsFor, mainScope } from '../../scripts/ci/ci-scope.ts'

describe('ciScope', () => {
  it.each([
    [['AGENTS.md']],
    [['README.md', 'DESIGN.md']],
    [['docs/legacy/plan.md', 'docs/img/captura.png']],
    [['openwiki/index.md', 'openwiki/assets/x.json']],
    [['.claude/skills/x/SKILL.md']],
  ])('solo documentación: %j', (files) => {
    expect(ciScope(files)).toBe('docs')
  })

  it.each([
    [['scripts/import/import-checklist-captures.ts']],
    [['scripts/refresh-game-data.ts', 'tests/integration/refresh-achievements.test.ts']],
    [['scripts/dungeon-notes.ts', 'scripts/payload-script.ts']],
    [['scripts/hooks/gga-review.sh', 'tests/unit/gga-review-hook.test.ts']],
    [['scripts/review-release.ts', 'scripts/review-release-plan.ts']],
    [['scripts/changelog.ts', 'scripts/changelog-plan.ts', 'scripts/changelog-prs.ts']],
    [['scripts/redirects/build-stub-redirects.ts', 'scripts/redirects/stub-map.ts']],
    [['scripts/media-sizes.ts', 'scripts/build-icons.ts']],
    [['scripts/seed-site-copy.ts']],
    [['scripts/zone-backgrounds.ts']],
    [['scripts/stale-pages-notice.ts']],
    [['tests/fixtures/dofusdb/quest.json']],
    [['lefthook.yml', '.gga', 'vitest.config.mts', 'eslint.config.mjs']],
    [['vitest.coverage.mts']],
    [['renovate.json']],
    [['scripts/import/x.ts', 'AGENTS.md']],
  ])('no toca el sitio compilado: %j', (files) => {
    expect(ciScope(files)).toBe('offline')
  })

  it.each([
    [['src/lib/news/news.json']],
    [['CHANGELOG.md', 'src/lib/news/news.json']],
    [['src/lib/news/news.json', 'docs/agents/deploys.md']],
  ])('solo los textos de Novedades, con su changelog: %j', (files) => {
    expect(ciScope(files)).toBe('news')
  })

  // Ninguno de los dos niveles corre todo lo que pide el otro: offline no compila el sitio y
  // news no corre la integración.
  it('las novedades con algo de fuera del sitio lo corren todo', () => {
    expect(ciScope(['src/lib/news/news.json', 'scripts/changelog.ts'])).toBe('full')
    expect(ciScope(['tests/unit/news.test.tsx', 'src/lib/news/news.json'])).toBe('full')
  })

  it.each([
    [['src/lib/news/news.ts']],
    [['src/lib/news/news.json', 'src/components/news/NewsPage.tsx']],
    [['src/lib/news/news.json', 'public/img/novedades/lupa-dark.webp']],
    [['src/app/(frontend)/page.tsx']],
    [['src/collections/DofusGuides.ts', 'AGENTS.md']],
    [['scripts/import/x.ts', 'src/lib/guides/format.ts']],
    [['package.json']],
    [['pnpm-lock.yaml']],
    [['.github/workflows/ci.yml']],
    [['.github/actions/setup/action.yml']],
    [['tests/e2e/guia.spec.ts']],
    [['tests/e2e/seed/guides.ts']],
    // Los fondos de zona que siembran las E2E y Lighthouse (tests/e2e/seed/).
    [['tests/fixtures/zones/astrub.jpg']],
    [['tests/fixtures/zones/anutropia.jpg', 'tests/fixtures/dofusdb/quest.json']],
    [['tests/e2e-dev-gate/x.spec.ts']],
    [['scripts/seed-e2e.ts']],
    [['scripts/lhci.ts']],
    [['scripts/lhci-env.ts']],
    [['scripts/clear-data-cache.ts']],
    [['scripts/db-e2e-reset.ts']],
    [['scripts/ci/playwright-chromium.sh']],
    [['scripts/ci/ci-scope.ts']],
    [['lighthouserc.cjs']],
    [['playwright.config.ts']],
    [['next.config.ts']],
    [['tsconfig.json']],
    [['public/img/logo.webp']],
    [['src/README.md']],
    [['un-archivo-nuevo.ts']],
  ])('puede cambiar el sitio, las E2E o los presupuestos: %j', (files) => {
    expect(ciScope(files)).toBe('full')
  })

  // El job Cambios usa git diff --no-renames: un archivo movido sale con su origen y su
  // destino, y el origen manda. Con detección de renombres solo saldría el destino.
  it.each([
    [['src/lib/x.ts', 'tests/fixtures/x.ts']],
    [['scripts/seed-e2e.ts', 'scripts/import/seed-e2e.ts']],
    [['src/README.md', 'docs/README.md']],
  ])('un archivo movido cuenta por su origen y su destino: %j', (files) => {
    expect(ciScope(files)).toBe('full')
  })

  it('sin archivos (diff vacío o desconocido) lo corre todo', () => {
    expect(ciScope([])).toBe('full')
  })

  it('ignora las líneas vacías', () => {
    expect(ciScope(['', 'AGENTS.md', '  '])).toBe('docs')
  })
})

describe('mainScope (push a main)', () => {
  const news = ['CHANGELOG.md', 'src/lib/news/news.json']

  it('lo que trae el push manda: código, lo corre todo', () => {
    expect(mainScope(['src/lib/x.ts'], [])).toBe('full')
    expect(mainScope(['docs/x.md', 'src/lib/x.ts'], [['docs/x.md']])).toBe('full')
  })

  it('en main no hay nivel offline: también lo corre todo', () => {
    expect(mainScope(['tests/unit/x.test.ts'], [])).toBe('full')
  })

  it('solo documentación o novedades: el CI reducido', () => {
    expect(mainScope(['docs/x.md'], [['docs/x.md'], ['src/lib/x.ts']])).toBe('docs')
    expect(mainScope(news, [news, ['src/lib/x.ts']])).toBe('news')
  })

  // Sin esto, un push de documentación dejaría en verde unas novedades que fallaron antes.
  it('suma los commits ligeros de antes, hasta el último con código', () => {
    expect(mainScope(['docs/x.md'], [['docs/x.md'], news, ['src/lib/x.ts']])).toBe('news')
    expect(mainScope(['docs/x.md'], [['docs/x.md'], ['src/lib/x.ts'], news])).toBe('docs')
  })

  it('sin archivos lo corre todo; un commit vacío no corta la cuenta', () => {
    expect(mainScope([], [])).toBe('full')
    expect(mainScope(['docs/x.md'], [['docs/x.md'], [], news])).toBe('news')
  })
})

describe('jobsFor', () => {
  // La auditoría corre siempre: un aviso crítico nuevo bloquea todos los PR, también los
  // de documentación, y solo tarda unos 16 s.
  // Varias unitarias leen documentos (docs/agents, docs/research).
  it('documentación: lint, formato, unitarias y auditoría', () => {
    expect(jobsFor('docs')).toEqual(['install', 'lint', 'unit', 'audit'])
  })

  it('novedades: compila el sitio y prueba solo su página', () => {
    expect(jobsFor('news')).toEqual([
      'install',
      'lint',
      'typecheck',
      'unit',
      'build',
      'e2e',
      'audit',
    ])
  })

  it('fuera del sitio: sin build, E2E ni presupuestos', () => {
    expect(jobsFor('offline')).toEqual([
      'install',
      'lint',
      'typecheck',
      'unit',
      'integration',
      'audit',
    ])
  })

  it('todo lo demás: todos los jobs', () => {
    expect(jobsFor('full')).toEqual([
      'install',
      'lint',
      'typecheck',
      'unit',
      'integration',
      'build',
      'e2e',
      'lighthouse',
      'audit',
    ])
  })
})

describe('scripts/ci/ci-scope.ts (CLI)', () => {
  const dirs: string[] = []
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  function run(stdin: string, extraEnv: Record<string, string | undefined> = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), 'ci-scope-'))
    dirs.push(dir)
    const output = path.join(dir, 'out')
    writeFileSync(output, '')
    const result = spawnSync('node', ['scripts/ci/ci-scope.ts'], {
      input: stdin,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_OUTPUT: output, ...extraEnv },
    })
    return {
      status: result.status,
      output: readFileSync(output, 'utf8'),
      stderr: result.stderr,
    }
  }

  it('lee los archivos de la entrada y escribe scope y jobs en GITHUB_OUTPUT', () => {
    const { status, output } = run('AGENTS.md\ndocs/x.md\n')

    expect(status).toBe(0)
    expect(output).toContain('scope=docs\n')
    expect(output).toContain('jobs=["install","lint","unit","audit"]\n')
  })

  it('en GitHub Actions sin GITHUB_OUTPUT falla en vez de no escribir nada', () => {
    const { status, stderr } = run('AGENTS.md\n', { GITHUB_ACTIONS: 'true', GITHUB_OUTPUT: '' })

    expect(status).not.toBe(0)
    expect(stderr).toMatch(/GITHUB_OUTPUT/)
  })

  it('CI_SCOPE_FULL=1 lo corre todo sin mirar la entrada', () => {
    const { status, output } = run('AGENTS.md\n', { CI_SCOPE_FULL: '1' })

    expect(status).toBe(0)
    expect(output).toContain('scope=full\n')
  })

  describe('con --main <commit anterior al push>', () => {
    const git = (cwd: string, ...args: string[]) => {
      const result = spawnSync(
        'git',
        ['-c', 'user.name=x', '-c', 'user.email=x@x.x', '-c', 'commit.gpgsign=false', ...args],
        { cwd, encoding: 'utf8' },
      )
      expect(result.status, result.stderr).toBe(0)
      return result.stdout.trim()
    }

    function repo(commits: string[][]) {
      const dir = mkdtempSync(path.join(tmpdir(), 'ci-scope-git-'))
      dirs.push(dir)
      git(dir, 'init', '-q')
      const shas = commits.map((files, i) => {
        for (const file of files) {
          mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
          writeFileSync(path.join(dir, file), String(i))
        }
        git(dir, 'add', '-A')
        git(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', `c${i}`)
        return git(dir, 'rev-parse', 'HEAD')
      })
      return { dir, shas }
    }

    const scope = (cwd: string, before: string) => {
      const output = path.join(cwd, 'out')
      writeFileSync(output, '')
      const result = spawnSync('node', [path.resolve('scripts/ci/ci-scope.ts'), '--main', before], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, GITHUB_OUTPUT: output },
      })
      expect(result.status, result.stderr).toBe(0)
      return /scope=(\w+)/.exec(readFileSync(output, 'utf8'))?.[1]
    }

    it('mira lo que trae el push y los commits ligeros de antes', () => {
      const { dir, shas } = repo([
        ['src/a.ts'],
        ['src/lib/news/news.json'],
        ['docs/ñandú.md'],
        ['docs/b.md'],
      ])
      expect(scope(dir, shas[2])).toBe('news')
      expect(scope(dir, shas[0])).toBe('news')
    })

    it('un push con código lo corre todo, aunque su último commit sea de documentación', () => {
      const { dir, shas } = repo([['docs/a.md'], ['src/a.ts'], ['docs/b.md']])
      expect(scope(dir, shas[0])).toBe('full')
      expect(scope(dir, shas[1])).toBe('docs')
    })

    it.each(['0'.repeat(40), 'f'.repeat(40), ''])(
      'sin el commit anterior (%j) lo corre todo',
      (before) => {
        const { dir } = repo([['docs/a.md'], ['docs/b.md']])
        expect(scope(dir, before)).toBe('full')
      },
    )
  })
})
