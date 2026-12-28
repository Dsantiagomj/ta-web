import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { checkLiveness, resolveCommit, resolveVersion } from '@/lib/deploy/liveness'
import { setWarmingUp } from '@/lib/deploy/warming'

const ROOT = process.cwd()
const ROUTE = 'src/app/(frontend)/api/health/route.ts'

/** Lo que importa un archivo, también con import() y require(), sin los imports de solo tipo. */
function runtimeSpecifiers(file: string): string[] {
  if (file.endsWith('.json')) return []
  const source = readFileSync(file, 'utf8')
  return [
    ...source.matchAll(/^\s*(?:import|export)\s+(?!type\b)[^'"]*?from\s+['"]([^'"]+)['"]/gm),
    ...source.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm),
    ...source.matchAll(/\b(?:import|require)\(\s*['"]([^'"]+)['"]/g),
  ].map((match) => match[1]!)
}

/** Los archivos y paquetes que carga la ruta, también de forma indirecta. */
function loadedBy(entry: string): string[] {
  const seen = new Set<string>()
  const visit = (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    for (const specifier of runtimeSpecifiers(join(ROOT, file))) {
      const base = specifier.startsWith('@/')
        ? join(ROOT, 'src', specifier.slice(2))
        : specifier.startsWith('.')
          ? join(ROOT, dirname(file), specifier)
          : null
      const found =
        base &&
        [base, ...['.ts', '.tsx', '/index.ts'].map((ext) => base + ext)].find(
          (path) => existsSync(path) && /\.\w+$/.test(path),
        )
      if (found) visit(relative(ROOT, found))
      else seen.add(specifier)
    }
  }
  visit(entry)
  return [...seen].sort()
}

describe('checkLiveness', () => {
  it('responde 200 con la versión y el commit, sin decir nada de la base', async () => {
    const response = checkLiveness({ version: '1.2.3', commit: 'abc123' })

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({ status: 'ok', version: '1.2.3', commit: 'abc123' })
  })
})

describe('mientras el proceso prepara su caché', () => {
  afterEach(() => setWarmingUp(false))

  it('responde 503 para que Railway no le dé visitas todavía, con el commit que arranca', async () => {
    setWarmingUp(true)

    const response = checkLiveness({ version: '1.2.3', commit: 'abc123' })

    expect(response.status).toBe(503)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({
      status: 'starting',
      version: '1.2.3',
      commit: 'abc123',
    })
  })
})

describe('GET /api/health', () => {
  afterEach(() => vi.unstubAllEnvs())

  // Con la base caída al arrancar, Payload no se inicia y todo lo que pasa por él da 500: la
  // comprobación de vida no puede cargarlo. Y si consultara la base, cada monitor la tendría
  // despierta (el corte del 2026-11-13). La lista es cerrada: algo nuevo aquí se piensa antes.
  it('no carga Payload, su configuración ni la base', () => {
    expect(loadedBy(ROUTE)).toEqual([
      'package.json',
      ROUTE,
      'src/lib/deploy/commit.ts',
      'src/lib/deploy/liveness.ts',
      'src/lib/deploy/warming.ts',
    ])
  })

  it('responde con la versión y el commit desplegados, sin guardarse', async () => {
    vi.stubEnv('APP_VERSION', '1.2.3')
    vi.stubEnv('RAILWAY_GIT_COMMIT_SHA', 'abc123')
    const { GET, dynamic } = await import('@/app/(frontend)/api/health/route')

    const response = GET()

    // Nunca generada en el build: diría la versión y el commit de entonces.
    expect(dynamic).toBe('force-dynamic')
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({ status: 'ok', version: '1.2.3', commit: 'abc123' })
  })
})

describe('resolveCommit', () => {
  it('prefiere el commit que inyecta Railway', () => {
    expect(resolveCommit({ RAILWAY_GIT_COMMIT_SHA: 'railway', GIT_COMMIT_SHA: 'git' })).toBe(
      'railway',
    )
  })

  it('usa GIT_COMMIT_SHA fuera de Railway', () => {
    expect(resolveCommit({ GIT_COMMIT_SHA: 'git' })).toBe('git')
  })

  it('devuelve dev sin ninguna de las dos, o si están vacías', () => {
    expect(resolveCommit({})).toBe('dev')
    expect(resolveCommit({ RAILWAY_GIT_COMMIT_SHA: ' ', GIT_COMMIT_SHA: '' })).toBe('dev')
  })
})

describe('resolveVersion', () => {
  it('usa la versión del release que fija APP_VERSION', () => {
    expect(resolveVersion({ APP_VERSION: '0.2.0' }, '0.0.0')).toBe('0.2.0')
  })

  it('quita los espacios de APP_VERSION', () => {
    expect(resolveVersion({ APP_VERSION: ' 1.2.3-rc.1 ' }, '0.0.0')).toBe('1.2.3-rc.1')
  })

  it('sin APP_VERSION, o vacía, usa la versión de package.json', () => {
    expect(resolveVersion({}, '0.0.0')).toBe('0.0.0')
    expect(resolveVersion({ APP_VERSION: ' ' }, '0.0.0')).toBe('0.0.0')
  })
})
