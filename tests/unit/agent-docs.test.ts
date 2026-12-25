import { existsSync, readdirSync, readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

/** Los archivos que nombra una guía para agentes, en sus tablas y en su texto. */
function namedFiles(guide: string): string[] {
  return [...readFileSync(guide, 'utf8').matchAll(/`(docs\/agents\/[\w./-]+\.md)`/g)].map(
    ([, file]) => file!,
  )
}

const markdownIn = (dir: string) =>
  readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .map((file) => `${dir}/${file}`)

// Un agente solo abre AGENTS.md y DESIGN.md: un archivo que ninguno nombra son reglas perdidas.
describe('las reglas repartidas en docs/agents', () => {
  it('AGENTS.md nombra el archivo de cada área', () => {
    expect(namedFiles('AGENTS.md')).toEqual(expect.arrayContaining(markdownIn('docs/agents')))
  })

  it('DESIGN.md nombra el archivo de cada pantalla', () => {
    expect(namedFiles('DESIGN.md')).toEqual(
      expect.arrayContaining(markdownIn('docs/agents/design')),
    )
  })

  it('todos los archivos que nombran existen', () => {
    const missing = [...namedFiles('AGENTS.md'), ...namedFiles('DESIGN.md')].filter(
      (file) => !existsSync(file),
    )
    expect(missing).toEqual([])
  })
})
