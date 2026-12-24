import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Un solo anillo de foco para toda la web (DESIGN.md, Accessibility): el grosor sale de
// --focus-width y la regla está en globals.css. El panel de Payload tiene el suyo en .scss.

const sheets = readdirSync('src', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.css'))
  .map((entry) => join(entry.parentPath, entry.name))
  .sort()

describe('anillo de foco', () => {
  it('ningún componente escribe a mano el grosor', () => {
    const byHand = sheets.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          // En el modo de contraste alto lo pinta el sistema: no es el anillo de foco.
          /outline(-width)?:/.test(line) &&
          !/outline: none|var\(--focus-width\)|Highlight/.test(line)
            ? [`${file}:${i + 1} ${line.trim()}`]
            : [],
        ),
    )
    expect(byHand).toEqual([])
  })

  it('la regla general pinta el anillo con la tinta', () => {
    const globals = readFileSync('src/styles/globals.css', 'utf8')
    expect(globals).toMatch(
      /\n {2}:focus-visible \{\n {4}outline: var\(--focus-width\) solid var\(--color-ink\);/,
    )
    expect(readFileSync('src/styles/theme.css', 'utf8')).toContain('--focus-width: 2px;')
  })
})
