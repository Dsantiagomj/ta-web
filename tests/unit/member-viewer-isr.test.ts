import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

// ENT-3 / S11. Las páginas ISR nunca leen la sesión ni los derechos del miembro: el mismo
// HTML para todos. Esta guarda recorre el grafo de imports locales de cada módulo de ruta
// ISR de `src/app/(frontend)` y falla si alguno llega a `viewer`, `auth` o `entitlements`.
//
// Qué es una ruta ISR: todo `page`, `route` y `layout` de `(frontend)` salvo los que exportan
// `dynamic = 'force-dynamic'` (esos se renderizan por petición y pueden mirar la sesión).
// Las `layout` cuentan siempre: envuelven páginas ISR. Es la regla más estricta, a propósito.

const SRC = path.resolve(__dirname, '../../src')

const FORBIDDEN = ['lib/members/viewer', 'lib/members/auth', 'lib/members/entitlements']
// Límites del recorrido: la configuración de Payload registra las tablas de miembros
// (`schema.ts` solo toma de `entitlements.ts` las constantes de los estados), pero no decide
// nada con ellas. No se atraviesan; los módulos de arriba sí se vigilan por su nombre.
const BOUNDARIES = ['payload.config', 'lib/members/schema']

const EXTENSIONS = ['.ts', '.tsx', '.mts', '/index.ts', '/index.tsx']

function listFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(full))
    else out.push(full)
  }
  return out
}

function importsOf(source: string): string[] {
  const found: string[] = []
  const patterns = [
    /\b(?:import|export)\s[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
  ]
  for (const pattern of patterns) for (const m of source.matchAll(pattern)) found.push(m[1]!)
  return found
}

function resolveLocal(spec: string, from: string, src: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = path.join(src, spec.slice(2))
  else if (spec === '@payload-config') base = path.join(src, 'payload.config')
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec)
  else return null
  for (const ext of ['', ...EXTENSIONS]) {
    const candidate = base + ext
    if (existsSync(candidate) && !readdirSafe(candidate)) return candidate
  }
  return null
}

function readdirSafe(p: string): boolean {
  try {
    readdirSync(p)
    return true
  } catch {
    return false
  }
}

const rel = (file: string, src: string) =>
  path
    .relative(src, file)
    .replace(/\.(tsx?|mts)$/, '')
    .replace(/\/index$/, '')

const isForbidden = (file: string, src: string) => FORBIDDEN.includes(rel(file, src))
const isBoundary = (file: string, src: string) => BOUNDARIES.includes(rel(file, src))

function isIsrRoute(file: string, source: string): boolean {
  if (!/^(page|route|layout)\.(ts|tsx)$/.test(path.basename(file))) return false
  // Al principio de una línea: un `// export const dynamic = …` comentado no la exime.
  return !/^export\s+const\s+dynamic\s*=\s*['"]force-dynamic['"]/m.test(source)
}

/**
 * Cadenas «root → … → módulo vigilado» del grafo de imports locales desde `root`. Los
 * límites (BOUNDARIES) no se atraviesan, salvo el propio `root`.
 */
function chainsFrom(root: string, src: string): string[] {
  const chains: string[] = []
  const seen = new Set<string>([root])
  const queue: string[][] = [[root]]
  while (queue.length > 0) {
    const chain = queue.shift()!
    const file = chain[chain.length - 1]!
    if (isForbidden(file, src)) {
      chains.push(chain.map((f) => rel(f, src)).join(' -> '))
      continue
    }
    if (file !== root && isBoundary(file, src)) continue
    for (const spec of importsOf(readFileSync(file, 'utf8'))) {
      const next = resolveLocal(spec, file, src)
      if (!next || seen.has(next)) continue
      seen.add(next)
      queue.push([...chain, next])
    }
  }
  return chains
}

/** Cadenas «ruta ISR → … → módulo vigilado» que encuentra bajo `src`. */
export function findIsrViolations(src: string): string[] {
  const frontend = path.join(src, 'app', '(frontend)')
  const violations: string[] = []
  for (const root of listFiles(frontend)) {
    if (!/\.(ts|tsx)$/.test(root)) continue
    if (!isIsrRoute(root, readFileSync(root, 'utf8'))) continue
    violations.push(...chainsFrom(root, src))
  }
  return violations
}

// Los árboles de prueba van al directorio temporal del sistema y se borran al terminar.
const fixtures: string[] = []
afterAll(() => {
  for (const dir of fixtures) rmSync(dir, { recursive: true, force: true })
})

function fixture(files: Record<string, string>): string {
  const src = mkdtempSync(path.join(tmpdir(), 'isr-guard-'))
  fixtures.push(src)
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(src, name)
    mkdirSync(path.dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return src
}

describe('las páginas ISR no leen la sesión del miembro', () => {
  it('ninguna ruta ISR de (frontend) llega a viewer, auth o entitlements', () => {
    expect(findIsrViolations(SRC)).toEqual([])
  })

  it('la guarda ve un import directo', () => {
    const src = fixture({
      'app/(frontend)/[slug]/page.tsx': "import { getViewer } from '@/lib/members/viewer'\n",
      'lib/members/viewer.ts': 'export const getViewer = 1\n',
    })
    expect(findIsrViolations(src)).toEqual(['app/(frontend)/[slug]/page -> lib/members/viewer'])
  })

  it('la guarda ve un import transitivo, relativo y dinámico', () => {
    const src = fixture({
      'app/(frontend)/page.tsx': "export { x } from './data'\n",
      'app/(frontend)/data.ts': "export const x = () => import('../../lib/helper')\n",
      'lib/helper.ts': "import { isPremium } from './members/entitlements'\n",
      'lib/members/entitlements.ts': 'export const isPremium = 1\n',
    })
    expect(findIsrViolations(src)).toEqual([
      'app/(frontend)/page -> app/(frontend)/data -> lib/helper -> lib/members/entitlements',
    ])
  })

  it('una ruta force-dynamic puede importarlos', () => {
    const src = fixture({
      'app/(frontend)/cuenta/page.tsx':
        "export const dynamic = 'force-dynamic'\nimport '@/lib/members/auth'\n",
      'lib/members/auth.ts': 'export {}\n',
    })
    expect(findIsrViolations(src)).toEqual([])
  })

  it('un force-dynamic comentado no exime a la ruta', () => {
    const src = fixture({
      'app/(frontend)/[slug]/page.tsx':
        "// export const dynamic = 'force-dynamic'\nimport '@/lib/members/auth'\n",
      'lib/members/auth.ts': 'export {}\n',
    })
    expect(findIsrViolations(src)).toEqual(['app/(frontend)/[slug]/page -> lib/members/auth'])
  })

  it('los límites no esconden nada: la configuración no llega a los módulos vigilados y schema solo toma entitlements, que no importa nada local', () => {
    expect(chainsFrom(path.join(SRC, 'payload.config.ts'), SRC)).toEqual([])
    expect(chainsFrom(path.join(SRC, 'lib/members/schema.ts'), SRC)).toEqual([
      'lib/members/schema -> lib/members/entitlements',
    ])
    const entitlements = path.join(SRC, 'lib/members/entitlements.ts')
    const local = importsOf(readFileSync(entitlements, 'utf8')).filter((spec) =>
      resolveLocal(spec, entitlements, SRC),
    )
    expect(local).toEqual([])
  })

  it('la layout cuenta como ISR y la configuración de Payload es un límite', () => {
    const src = fixture({
      'app/(frontend)/layout.tsx': "import '@/lib/members/auth'\n",
      'app/(frontend)/[slug]/page.tsx': "import config from '@payload-config'\n",
      'payload.config.ts': "import '@/lib/members/schema'\n",
      'lib/members/schema.ts': "import './entitlements'\n",
      'lib/members/entitlements.ts': 'export {}\n',
      'lib/members/auth.ts': 'export {}\n',
    })
    expect(findIsrViolations(src)).toEqual(['app/(frontend)/layout -> lib/members/auth'])
  })
})
