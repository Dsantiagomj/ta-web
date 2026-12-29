import { describe, expect, it } from 'vitest'

import {
  addPullRequests,
  cutVersion,
  lastRelease,
  mainCommits,
  mentionedPullRequests,
  parseChangelogArgs,
  pullRequestsInRange,
  pendingVersion,
  releaseWarnings,
  sectionBody,
  skipsChangelog,
} from '../../scripts/changelog-plan.ts'

// `pnpm changelog`: CHANGELOG.md se pone al día al preparar un release, no en cada PR.

const url = (number: number) => `https://github.com/Dsantiagomj/ta-web/pull/${number}`
const pr = (number: number, title: string) => ({ number, title, url: url(number) })

const CHANGELOG = `# Cambios

Presentación.

## Sin publicar

### Arreglos

- Lo escrito a mano ([#12](${url(12)})).

## v1.1.0 (2026-12-02)

### Nuevo

- El Ocre vuelve ([#10](${url(10)}), [#11](${url(11)})).

## v1.0.0 (2026-12-01)

Primera versión.
`

describe('mentionedPullRequests', () => {
  it('saca los números de los enlaces a PR, no cualquier #n del texto', () => {
    const text = `Misión #215 ([#10](${url(10)}), [#11](${url(11)}))`
    expect([...mentionedPullRequests(text)]).toEqual([10, 11])
  })
})

describe('skipsChangelog', () => {
  it('salta el refresco diario de la wiki y el propio changelog', () => {
    expect(skipsChangelog('docs(openwiki): refresco diario 2026-12-23')).toBe(true)
    expect(skipsChangelog('docs(changelog): v1.27.0')).toBe(true)
    expect(skipsChangelog('docs(legal): los textos')).toBe(false)
    expect(skipsChangelog('feat(changelog): el script')).toBe(false)
  })
})

describe('addPullRequests', () => {
  it('añade a «Sin publicar» los PR que faltan, por grupo, sin tocar lo escrito', () => {
    const next = addPullRequests(CHANGELOG, 'Sin publicar', [
      pr(12, 'fix(cache): ya está'),
      pr(13, 'fix(cuentas): el menú cabe'),
      pr(14, 'feat(seo)!: títulos nuevos'),
      pr(15, 'perf: menos HTML'),
      pr(16, 'Un título sin tipo'),
      pr(17, 'docs(openwiki): refresco diario 2026-12-23'),
    ])
    expect(sectionBody(next, 'Sin publicar')).toBe(`### Nuevo

- **seo:** títulos nuevos ([#14](${url(14)})).

### Mejoras

- Menos HTML ([#15](${url(15)})).

### Arreglos

- Lo escrito a mano ([#12](${url(12)})).
- **cuentas:** el menú cabe ([#13](${url(13)})).

### Interno

- Un título sin tipo ([#16](${url(16)})).`)
    expect(sectionBody(next, 'v1.1.0')).toBe(sectionBody(CHANGELOG, 'v1.1.0'))
    expect(next.startsWith('# Cambios\n\nPresentación.\n\n## Sin publicar\n')).toBe(true)
  })

  it('correrlo dos veces no cambia nada, y un PR de una versión anterior no vuelve', () => {
    const once = addPullRequests(CHANGELOG, 'Sin publicar', [pr(10, 'feat: a'), pr(13, 'fix: b')])
    expect(once).not.toMatch(/- A \(/)
    expect(addPullRequests(once, 'Sin publicar', [pr(10, 'feat: a'), pr(13, 'fix: b')])).toBe(once)
  })

  it('sin PR nuevos deja el archivo byte a byte', () => {
    expect(addPullRequests(CHANGELOG, 'Sin publicar', [pr(12, 'fix: x')])).toBe(CHANGELOG)
  })

  it('escapa lo que Markdown leería como formato en un título', () => {
    const next = addPullRequests(CHANGELOG, 'Sin publicar', [pr(20, 'fix(web): <main> y [a] *b*')])
    expect(next).toContain('\\<main> y \\[a\\] \\*b\\*')
  })
})

describe('cutVersion', () => {
  it('«Sin publicar» pasa a ser la versión, con su fecha, y queda vacía', () => {
    const next = cutVersion(CHANGELOG, '1.2.0', '2026-12-24')
    expect(sectionBody(next, 'Sin publicar')).toBe('')
    expect(sectionBody(next, 'v1.2.0')).toBe(sectionBody(CHANGELOG, 'Sin publicar'))
    expect(next).toContain('## Sin publicar\n\n## v1.2.0 (2026-12-24)\n\n### Arreglos')
    expect(next.indexOf('## v1.2.0')).toBeLessThan(next.indexOf('## v1.1.0'))
  })

  it('si la versión ya tiene sección, le suma lo que haya sin publicar y pone la fecha', () => {
    const cut = cutVersion(CHANGELOG, '1.2.0', '2026-12-24')
    const late = addPullRequests(cut, 'Sin publicar', [
      pr(21, 'fix(x): tarde'),
      pr(22, 'feat: algo'),
    ])
    const again = cutVersion(late, '1.2.0', '2026-12-25')
    expect(sectionBody(again, 'Sin publicar')).toBe('')
    expect(again.match(/^## v1\.2\.0/gm)).toHaveLength(1)
    expect(again).toContain('## v1.2.0 (2026-12-25)')
    expect(sectionBody(again, 'v1.2.0')).toBe(`### Nuevo

- Algo ([#22](${url(22)})).

### Arreglos

- Lo escrito a mano ([#12](${url(12)})).
- **x:** tarde ([#21](${url(21)})).`)
  })

  it('no confunde v1.2.0 con v1.2.0-rc.1', () => {
    const rc = cutVersion(CHANGELOG, '1.2.0-rc.1', '2026-12-24')
    expect(sectionBody(rc, 'v1.2.0')).toBeUndefined()
    expect(sectionBody(rc, 'v1.2.0-rc.1')).toContain('Lo escrito a mano')
  })
})

describe('sectionBody', () => {
  it('la última sección llega al final del archivo, y una que no existe es undefined', () => {
    expect(sectionBody(CHANGELOG, 'v1.0.0')).toBe('Primera versión.')
    expect(sectionBody(CHANGELOG, 'v9.9.9')).toBeUndefined()
  })
})

describe('pendingVersion', () => {
  it('es la versión preparada que aún no se publicó, si la hay', () => {
    expect(pendingVersion(CHANGELOG, 'v1.1.0')).toBeUndefined()
    expect(pendingVersion(cutVersion(CHANGELOG, '1.2.0', '2026-12-24'), 'v1.1.0')).toBe('v1.2.0')
  })
})

describe('releaseWarnings', () => {
  const pending = [pr(12, 'fix: x'), pr(13, 'fix(y): z'), pr(17, 'docs(openwiki): refresco')]

  it('avisa si no hay sección de la próxima versión por encima del último tag', () => {
    const [warning] = releaseWarnings(CHANGELOG, 'v1.1.0', [pr(12, 'fix: x')])
    expect(warning).toMatch(/pnpm changelog <versión>/)
  })

  it('avisa si el changelog de lo último publicado no volvió a main', () => {
    expect(releaseWarnings(CHANGELOG, 'v1.1.1', pending)).toEqual([
      expect.stringMatching(/sección de v1\.1\.1, la última publicada/),
    ])
  })

  it('avisa de los PR que ninguna sección nombra', () => {
    const cut = cutVersion(CHANGELOG, '1.2.0', '2026-12-24')
    const warnings = releaseWarnings(cut, 'v1.1.0', pending)
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('#13')
    expect(warnings[0]).not.toContain('#17')
  })

  it('avisa de lo que quedó en «Sin publicar»', () => {
    const late = addPullRequests(cutVersion(CHANGELOG, '1.2.0', '2026-12-24'), 'Sin publicar', [
      pr(13, 'fix(y): z'),
    ])
    expect(releaseWarnings(late, 'v1.1.0', pending)).toEqual([
      expect.stringContaining('Sin publicar'),
    ])
  })

  it('avisa si la próxima sección está vacía o hay dos versiones sin publicar', () => {
    const twice = cutVersion(cutVersion(CHANGELOG, '1.2.0', '2026-12-24'), '1.3.0', '2026-12-24')
    expect(releaseWarnings(twice, 'v1.1.0', [])).toEqual([
      expect.stringMatching(/v1\.3\.0, v1\.2\.0/),
      expect.stringMatching(/v1\.3\.0 está vacía/),
    ])
  })

  it('sin la lista de PR sigue mirando lo que dice el archivo', () => {
    expect(releaseWarnings(CHANGELOG, 'v1.1.0')).toHaveLength(1)
    expect(releaseWarnings(cutVersion(CHANGELOG, '1.2.0', '2026-12-24'), 'v1.1.0')).toEqual([])
  })

  it('con todo en su sección no dice nada', () => {
    const ready = cutVersion(
      addPullRequests(CHANGELOG, 'Sin publicar', pending),
      '1.2.0',
      '2026-12-24',
    )
    expect(releaseWarnings(ready, 'v1.1.0', pending)).toEqual([])
  })
})

describe('lastRelease', () => {
  it('es la versión más alta, no la última por orden de letras ni una de prueba', () => {
    expect(lastRelease(['v1.9.0', 'v1.39.0', 'v1.38.1', 'v2.0.0-rc.1', 'otra', ''])).toBe('v1.39.0')
    expect(lastRelease(['otra'])).toBeUndefined()
  })
})

describe('mainCommits', () => {
  const [own, copy, original] = ['a', 'b', 'c'].map((letter) => letter.repeat(40))

  it('el que llegó con cherry-pick -x cuenta también como el de main', () => {
    const log = `${own}\nUn cuerpo.\n\0\n${copy}\nOtro.\n\n(cherry picked from commit ${original})\n\0\n`
    expect(mainCommits(log)).toEqual([own, copy, original])
    expect(mainCommits('')).toEqual([])
  })

  it('traído dos veces, cuenta como cada uno de los que nombra', () => {
    const trailers = [original, own].map((hash) => `(cherry picked from commit ${hash})\n`).join('')
    expect(mainCommits(`${copy}\n${trailers}\0\n`)).toEqual([copy, original, own])
  })
})

describe('pullRequestsInRange', () => {
  it('cruza cada PR con su último commit, en el orden de main, y deja fuera los demás', () => {
    const merged = [
      { ...pr(3, 'fix: tercero'), mergeCommit: { oid: 'd' } },
      { ...pr(2, 'fix: de otro rango'), mergeCommit: { oid: 'z' } },
      { ...pr(1, 'feat: primero'), mergeCommit: { oid: 'b' } },
      { ...pr(4, 'feat: sin commit'), mergeCommit: null },
    ]
    expect(pullRequestsInRange(['a', 'b', 'c', 'd', 'e'], merged)).toEqual([
      pr(1, 'feat: primero'),
      pr(3, 'fix: tercero'),
    ])
  })

  it('un PR sale una vez aunque su commit esté dos', () => {
    const merged = [{ ...pr(1, 'feat: primero'), mergeCommit: { oid: 'b' } }]
    expect(pullRequestsInRange(['b', 'c', 'b'], merged)).toEqual([pr(1, 'feat: primero')])
  })
})

describe('parseChangelogArgs', () => {
  it('sin nada, con una versión o con --notes', () => {
    expect(parseChangelogArgs([])).toEqual({ mode: 'pending' })
    expect(parseChangelogArgs(['1.27.0'])).toEqual({ mode: 'cut', version: '1.27.0' })
    expect(parseChangelogArgs(['--', 'v1.27.0'])).toEqual({ mode: 'cut', version: '1.27.0' })
    expect(parseChangelogArgs(['--notes', '1.27.0-rc.1'])).toEqual({
      mode: 'notes',
      version: '1.27.0-rc.1',
    })
  })

  it('rechaza lo que no es una versión', () => {
    for (const argv of [['1.27'], ['--notes'], ['--otra'], ['1.27.0', '1.28.0'], ['01.2.3']])
      expect(() => parseChangelogArgs(argv)).toThrow(/Uso: pnpm changelog/)
  })
})
