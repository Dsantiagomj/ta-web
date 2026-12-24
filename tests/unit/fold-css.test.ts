import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

// Un solo plegable (DESIGN.md, Motion): Disclosure, o sus clases `fold` donde no se puede importar.

const files = (dir: string, end: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith(end) && !file.startsWith('admin/'))
    .map((file) => join(dir, file))

describe('los plegables de la web', () => {
  it('ningún componente pinta un <details> sin la clase compartida', () => {
    const loose = files('src/components', '.tsx').flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/^\s*<details\b[^>]*>/gm)]
        .filter(([tag]) => !/['"]fold\b/.test(tag))
        .map(([tag]) => `${file}: ${tag.trim()}`),
    )
    expect(loose).toEqual([])
  })

  it('solo ui.css desliza el contenido; la ficha, abierta desde 64rem, lo deja quieto', () => {
    const own = files('src/components', '.css').filter((file) =>
      readFileSync(file, 'utf8').includes('::details-content'),
    )
    expect(own.sort()).toEqual([
      'src/components/achievement/achievement.css',
      'src/components/ui/ui.css',
    ])
  })
})
