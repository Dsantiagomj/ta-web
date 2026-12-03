import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { copyBuild } from '../../scripts/copy-build.ts'

// El servidor E2E con Umami arranca sobre una copia del build (tests/e2e/app-server.ts): las
// páginas que el servidor principal ya guardó en la petición (ISR) no pueden pasar a la copia,
// porque llevan su entorno (sin Umami) y taparían las que genera el segundo servidor.

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function files(dir: string, base = dir): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? files(join(dir, entry.name), base)
        : [join(dir, entry.name).slice(base.length + 1)],
    )
    .sort()
}

function fakeBuild() {
  const root = mkdtempSync(join(tmpdir(), 'copy-build-'))
  dirs.push(root)
  const from = join(root, '.next')
  const write = (path: string, content = 'x') => {
    mkdirSync(join(from, path, '..'), { recursive: true })
    writeFileSync(join(from, path), content)
  }
  write('BUILD_ID')
  write('server/app/page.js')
  // Lo que pinta el build.
  write('server/app/_not-found.html')
  write('server/app/og.body')
  // Lo que guardó un servidor al atender peticiones (ISR) y la caché de compilación.
  write('server/route-cache/APP_PAGE/abc/$/index.html')
  write('server/route-cache/APP_PAGE/abc/$/seis-pies.html')
  write('cache/turbopack/x')
  return { root, from, to: join(root, '.next-copia') }
}

describe('copyBuild', () => {
  it('copia el build tal como lo dejó next build', () => {
    const { from, to } = fakeBuild()
    copyBuild(from, to)
    expect(files(to)).toEqual([
      'BUILD_ID',
      'server/app/_not-found.html',
      'server/app/og.body',
      'server/app/page.js',
    ])
  })

  it('no lleva las páginas que guardó un servidor, que traen su entorno, ni la caché de compilación', () => {
    const { from, to } = fakeBuild()
    copyBuild(from, to)
    expect(files(to).some((file) => /route-cache|^cache\//.test(file))).toBe(false)
  })

  it('si la copia ya existe, la deja como la primera vez', () => {
    const { from, to } = fakeBuild()
    copyBuild(from, to)
    writeFileSync(join(to, 'server/app/viejo.html'), 'stale')
    copyBuild(from, to)
    expect(files(to)).not.toContain('server/app/viejo.html')
  })
})
