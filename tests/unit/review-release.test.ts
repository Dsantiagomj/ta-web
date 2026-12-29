import { describe, expect, it } from 'vitest'

import {
  buildReviewPrompt,
  matchesGgaPattern,
  parseGgaPatterns,
  parseReviewArgs,
  parseReviewStatus,
  planBatches,
  releasePaths,
  renderReport,
  selectReviewFiles,
  reviewPieces,
  splitDiffByFile,
  splitFileDiff,
  summarize,
} from '../../scripts/review-release-plan.ts'

// `pnpm review:release`: la revisión con Fable de todo lo que entra en una release, por
// tandas que caben en un prompt. Aquí, la parte sin git ni claude.

describe('parseGgaPatterns', () => {
  it('lee FILE_PATTERNS y EXCLUDE_PATTERNS de .gga, sin espacios ni entradas vacías', () => {
    const gga = [
      '# comentario con FILE_PATTERNS="*.no"',
      'PROVIDER="claude"',
      'FILE_PATTERNS="*.ts, *.md,"',
      "EXCLUDE_PATTERNS='src/migrations/*,*.d.ts'",
    ].join('\n')
    expect(parseGgaPatterns(gga)).toEqual({
      include: ['*.ts', '*.md'],
      exclude: ['src/migrations/*', '*.d.ts'],
    })
  })

  it('sin FILE_PATTERNS revisa todo, como gga', () => {
    expect(parseGgaPatterns('PROVIDER="claude"')).toEqual({ include: ['*'], exclude: [] })
  })
})

describe('matchesGgaPattern', () => {
  it('un patrón que empieza por * compara el final de la ruta', () => {
    expect(matchesGgaPattern('src/app/page.tsx', '*.tsx')).toBe(true)
    expect(matchesGgaPattern('src/types/x.d.ts', '*.d.ts')).toBe(true)
    expect(matchesGgaPattern('src/app/page.tsx', '*.ts')).toBe(false)
  })

  it('los demás comparan la ruta entera o el nombre del archivo', () => {
    expect(matchesGgaPattern('pnpm-lock.yaml', 'pnpm-lock.yaml')).toBe(true)
    expect(matchesGgaPattern('src/payload-types.ts', 'payload-types.ts')).toBe(true)
    expect(matchesGgaPattern('src/migrations/2026_01_01.ts', 'src/migrations/*')).toBe(true)
    expect(matchesGgaPattern('src/migrations/sub/a.json', 'src/migrations/*')).toBe(true)
    expect(matchesGgaPattern('otra/src/migrations/a.ts', 'src/migrations/*')).toBe(false)
    expect(matchesGgaPattern('.claude/skills/x/SKILL.md', '.claude/skills/*')).toBe(true)
    expect(matchesGgaPattern('srcXmigrations/a.ts', 'src.migrations/*')).toBe(false)
  })
})

describe('selectReviewFiles', () => {
  it('se queda con lo que entra en FILE_PATTERNS y no en EXCLUDE_PATTERNS', () => {
    const patterns = {
      include: ['*.ts', '*.md', '*.css'],
      exclude: ['src/migrations/*', '*.d.ts', 'payload-types.ts'],
    }
    const files = [
      'src/lib/a.ts',
      'src/migrations/2026.ts',
      'next-env.d.ts',
      'src/payload-types.ts',
      'public/logo.png',
      'AGENTS.md',
      'src/app/globals.css',
    ]
    expect(selectReviewFiles(files, patterns)).toEqual([
      'src/lib/a.ts',
      'AGENTS.md',
      'src/app/globals.css',
    ])
  })
})

describe('splitDiffByFile', () => {
  it('parte la salida de git diff en un trozo por archivo, con el destino de los renombrados', () => {
    const a =
      'diff --git a/src/a.ts b/src/a.ts\nindex 1..2 100644\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-x\n+y\n'
    const b =
      'diff --git a/src/nuevo.ts b/src/nuevo.ts\nnew file mode 100644\n--- /dev/null\n+++ b/src/nuevo.ts\n@@ -0,0 +1 @@\n+z\n'
    const c =
      'diff --git a/viejo.md b/docs/nuevo.md\nsimilarity index 100%\nrename from viejo.md\nrename to docs/nuevo.md\n'
    expect(splitDiffByFile(a + b + c)).toEqual(
      new Map([
        ['src/a.ts', a],
        ['src/nuevo.ts', b],
        ['docs/nuevo.md', c],
      ]),
    )
  })

  it('sin diff no hay trozos', () => {
    expect(splitDiffByFile('')).toEqual(new Map())
  })
})

describe('planBatches', () => {
  it('junta archivos en orden hasta el límite de caracteres de diff por tanda', () => {
    const files = [
      { path: 'a.ts', chars: 40 },
      { path: 'b.ts', chars: 50 },
      { path: 'c.ts', chars: 30 },
      { path: 'd.ts', chars: 100 },
      { path: 'e.ts', chars: 1 },
    ]
    expect(planBatches(files, 100)).toEqual([
      { files: ['a.ts', 'b.ts'], chars: 90 },
      { files: ['c.ts'], chars: 30 },
      { files: ['d.ts'], chars: 100 },
      { files: ['e.ts'], chars: 1 },
    ])
  })

  it('un trozo que aun así pasa del límite va solo en su tanda', () => {
    const files = [
      { path: 'a.ts', chars: 10 },
      { path: 'enorme.ts', chars: 500 },
      { path: 'b.ts', chars: 10 },
    ]
    expect(planBatches(files, 100)).toEqual([
      { files: ['a.ts'], chars: 10 },
      { files: ['enorme.ts'], chars: 500 },
      { files: ['b.ts'], chars: 10 },
    ])
  })

  it('sin archivos no hay tandas', () => {
    expect(planBatches([], 100)).toEqual([])
  })
})

// Un diff de un archivo: la cabecera y tres hunks de 5 líneas.
const HEADER = 'diff --git a/x.ts b/x.ts\nindex 1..2 100644\n--- a/x.ts\n+++ b/x.ts\n'
const hunk = (n: number) => `@@ -${n},3 +${n},3 @@\n ctx${n}\n-old${n}\n+new${n}\n ctx${n}b\n`
const FILE_DIFF = HEADER + hunk(1) + hunk(10) + hunk(20)

/** Las líneas de cambio (+/-) de unos trozos, sin la cabecera ni las líneas @@. */
const changes = (parts: string[]) =>
  parts.flatMap((part) => part.split('\n').filter((line) => /^[-+](?![-+]{2} )/.test(line)))

describe('splitFileDiff', () => {
  it('un diff que cabe queda en un solo trozo, tal cual', () => {
    expect(splitFileDiff(FILE_DIFF, FILE_DIFF.length)).toEqual([FILE_DIFF])
  })

  it('el que no cabe se parte por hunks; cada trozo repite la cabecera y cabe', () => {
    const max = HEADER.length + hunk(1).length + hunk(10).length
    const parts = splitFileDiff(FILE_DIFF, max)
    expect(parts).toEqual([HEADER + hunk(1) + hunk(10), HEADER + hunk(20)])
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(max)
  })

  it('un hunk que no cabe solo se parte por líneas, sin perder ninguna', () => {
    const big = `@@ -1,40 +1,40 @@\n${Array.from({ length: 40 }, (_, i) => `+linea ${i}\n`).join('')}`
    const max = HEADER.length + 200
    const parts = splitFileDiff(HEADER + big, max)
    expect(parts.length).toBeGreaterThan(1)
    for (const part of parts) {
      expect(part.startsWith(HEADER)).toBe(true)
      expect(part.length).toBeLessThanOrEqual(max)
    }
    expect(changes(parts)).toEqual(changes([big]))
    // La continuación de un hunk lo dice en su línea @@.
    expect(parts[1]).toMatch(/^@@ -1,40 \+1,40 @@ \(continued\)$/m)
  })

  it('ninguna línea del diff se pierde, quepa o no', () => {
    for (const max of [120, 160, 400]) {
      expect(changes(splitFileDiff(FILE_DIFF, max))).toEqual(changes([FILE_DIFF]))
    }
  })
})

describe('reviewPieces', () => {
  it('cada archivo es un trozo; el que no cabe se parte en «parte i de n»', () => {
    const chunks = new Map([
      ['a.ts', 'diff a\n'],
      ['x.ts', FILE_DIFF],
    ])
    const max = HEADER.length + hunk(1).length + hunk(10).length
    expect(reviewPieces(['a.ts', 'x.ts'], chunks, max)).toEqual([
      { label: 'a.ts', diff: 'diff a\n' },
      { label: 'x.ts (parte 1 de 2)', diff: HEADER + hunk(1) + hunk(10) },
      { label: 'x.ts (parte 2 de 2)', diff: HEADER + hunk(20) },
    ])
  })
})

describe('parseReviewStatus', () => {
  it('lee el veredicto de la primera línea con texto', () => {
    expect(parseReviewStatus('STATUS: PASSED\nNada que señalar.')).toBe('passed')
    expect(parseReviewStatus('\n  STATUS: FAILED  \n- a.ts:3 alta')).toBe('failed')
  })

  it('sin una línea STATUS exacta al principio, la tanda cuenta como error', () => {
    expect(parseReviewStatus('')).toBeNull()
    expect(parseReviewStatus('Revisé el diff.\nSTATUS: PASSED')).toBeNull()
    expect(parseReviewStatus('STATUS: PASSED?')).toBeNull()
    expect(parseReviewStatus('status: passed')).toBeNull()
  })
})

describe('parseReviewArgs', () => {
  it('sin argumentos, desde la última release y de verdad', () => {
    expect(parseReviewArgs([])).toEqual({
      since: undefined,
      head: 'origin/main',
      dryRun: false,
    })
  })

  it('acepta --since <ref>, --since=<ref> y --dry-run', () => {
    expect(parseReviewArgs(['--since', 'v0.1.0', '--dry-run'])).toEqual({
      since: 'v0.1.0',
      head: 'origin/main',
      dryRun: true,
    })
    expect(parseReviewArgs(['--since=origin/main~3'])).toEqual({
      since: 'origin/main~3',
      head: 'origin/main',
      dryRun: false,
    })
  })

  it('ignora el -- que pnpm puede dejar delante', () => {
    expect(parseReviewArgs(['--', '--dry-run'])).toEqual({
      since: undefined,
      head: 'origin/main',
      dryRun: true,
    })
  })

  it('acepta --head <ref> y --head=<ref>, la rama de un release parcial', () => {
    const head = 'origin/release/v1.39.0'
    expect(parseReviewArgs(['--head', head]).head).toBe(head)
    expect(parseReviewArgs([`--head=${head}`]).head).toBe(head)
    expect(() => parseReviewArgs(['--head'])).toThrow(/--head/)
    expect(() => parseReviewArgs(['--head='])).toThrow(/--head/)
    expect(() => parseReviewArgs(['--head', '--dry-run'])).toThrow(/--head/)
  })

  it('rechaza lo que no conoce y un --since sin valor', () => {
    expect(() => parseReviewArgs(['--desde', 'v1'])).toThrow(/--desde/)
    expect(() => parseReviewArgs(['--since'])).toThrow(/--since/)
    expect(() => parseReviewArgs(['--since', '--dry-run'])).toThrow(/--since/)
  })
})

describe('releasePaths', () => {
  it('el worktree y el informe van junto al repo, en <repo>-worktrees; el worktree es de esta ejecución', () => {
    expect(releasePaths('/código/ta-web', 'v0.1.1', 'abc1234', '1700000000-42')).toEqual({
      worktree: '/código/ta-web-worktrees/revision-release-1700000000-42',
      report: '/código/ta-web-worktrees/revision-release-v0.1.1..abc1234.md',
    })
  })

  it('una ref con barras o virgulillas no crea carpetas en el nombre del informe', () => {
    expect(releasePaths('/r/ta-web', 'origin/main~3', 'abc1234', '1').report).toBe(
      '/r/ta-web-worktrees/revision-release-origin-main-3..abc1234.md',
    )
  })
})

describe('buildReviewPrompt', () => {
  it('da las reglas, el diff de la tanda y el formato de la respuesta', () => {
    const prompt = buildReviewPrompt({
      rules: '# Reglas\nNada de any.',
      range: 'v0.1.1...abc1234',
      batch: 2,
      total: 5,
      files: ['src/a.ts', 'src/b.ts'],
      diff: 'diff --git a/src/a.ts b/src/a.ts\n+const x: any = 1\n',
    })
    expect(prompt).toContain('# Reglas\nNada de any.')
    expect(prompt).toContain('batch 2 of 5')
    expect(prompt).toContain('v0.1.1...abc1234')
    expect(prompt).toContain('- src/a.ts\n- src/b.ts')
    expect(prompt).toContain('+const x: any = 1')
    expect(prompt).toMatch(/first line.*exactly `STATUS: PASSED` or `STATUS: FAILED`/)
    expect(prompt).toMatch(/Read, Grep and Glob/)
    // Un archivo grande llega en partes; el resto se revisa en otras tandas.
    expect(prompt).toMatch(/split into parts by hunk/)
  })
})

describe('summarize y renderReport', () => {
  const results = [
    {
      batch: 1,
      files: ['a.ts'],
      chars: 10,
      outcome: 'passed' as const,
      output: 'STATUS: PASSED',
    },
    {
      batch: 2,
      files: ['b.ts', 'c.ts'],
      chars: 20,
      outcome: 'failed' as const,
      output: 'STATUS: FAILED\n- b.ts:1 alta: rompe el login',
    },
    {
      batch: 3,
      files: ['d.ts'],
      chars: 5,
      outcome: 'errored' as const,
      output: 'se agotó el tiempo',
    },
  ]

  it('cuenta las tandas por resultado', () => {
    expect(summarize(results)).toEqual({ passed: 1, failed: 1, errored: 1 })
  })

  it('el informe lleva el rango, el resumen y cada tanda con sus archivos y la respuesta', () => {
    const report = renderReport({ range: 'v0.1.1...abc1234', model: 'fable', results })
    expect(report).toMatch(/^# Revisión de release v0\.1\.1\.\.\.abc1234\n/)
    expect(report).toContain('fable')
    expect(report).toContain('1 aprobadas, 1 con fallos, 1 con error')
    expect(report).toContain('## Tanda 2 de 3: con fallos')
    expect(report).toContain('- `b.ts`\n- `c.ts`')
    expect(report).toContain('- b.ts:1 alta: rompe el login')
    expect(report).toContain('## Tanda 3 de 3: error')
    expect(report).toContain('se agotó el tiempo')
  })
})
