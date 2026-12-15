import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

// Una etiqueta (v7.0.1) se puede mover a otro commit; un SHA no. Los workflows con secretos
// (release.yml lleva RAILWAY_TOKEN) solo ejecutan el código que se revisó.
function yamlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return yamlFiles(path)
    return /\.ya?ml$/.test(name) ? [path] : []
  })
}

describe('acciones de GitHub', () => {
  const uses = yamlFiles('.github').flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].map((match) => ({
      file,
      ref: match[1],
    })),
  )

  it('hay acciones que revisar', () => {
    expect(uses.length).toBeGreaterThan(0)
  })

  it('cada acción de terceros va fijada a un SHA de commit completo', () => {
    const external = uses.filter(({ ref }) => !ref.startsWith('./'))
    const unpinned = external.filter(({ ref }) => !/@[0-9a-f]{40}$/.test(ref))
    expect(unpinned).toEqual([])
  })
})
