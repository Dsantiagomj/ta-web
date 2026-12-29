import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

// Un solo velo y una sola caja para los diálogos (DESIGN.md, Components: Dialog).

const files = (end: string) =>
  readdirSync('src/components', { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith(end) && !file.startsWith('admin/'))
    .map((file) => join('src/components', file))

describe('los diálogos de la web', () => {
  it('solo ui.css pinta el velo', () => {
    const own = files('.css').filter((file) => readFileSync(file, 'utf8').includes('::backdrop'))
    expect(own).toEqual(['src/components/ui/ui.css'])
  })

  it('todo <dialog> es la caja común, salvo las hojas, los paneles y el visor', () => {
    const loose = files('.tsx').flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/^\s*<dialog\b[^>]*?className=(\S+)/gm)]
        .map(([, name]) => name!)
        .filter((name) => !/['"]dlg\b/.test(name)),
    )
    expect(loose.sort()).toEqual(['"ck-sheet"', '"dpanel"', '"sheet"', '"tb-panel"', '"viewer"'])
  })
})
