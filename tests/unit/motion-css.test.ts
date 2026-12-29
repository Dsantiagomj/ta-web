import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// El movimiento sale de los tokens y el movimiento reducido, de una sola regla (DESIGN.md,
// Motion). El panel de Payload no carga estos estilos y tiene los suyos en .scss.

const GLOBALS = 'src/styles/globals.css'
const THEME = 'src/styles/theme.css'

interface Declaration {
  file: string
  line: number
  /** Las cabeceras de los bloques que la contienen, de fuera a dentro. */
  within: string[]
  prop: string
  value: string
}

/** Las declaraciones y las cabeceras de bloque de una hoja. Los paréntesis y las comillas
    protegen lo de dentro, para que un `;` de una URL no corte nada. */
function read(file: string): { declarations: Declaration[]; blocks: string[] } {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) =>
    c.replace(/[^\n]/g, ' '),
  )
  const declarations: Declaration[] = []
  const blocks: string[] = []
  const within: string[] = []
  let start = 0
  for (const token of css.matchAll(/"[^"]*"|'[^']*'|\((?:[^()]|\([^()]*\))*\)|[{};]/g)) {
    if (!/^[{};]$/.test(token[0])) continue
    const text = css.slice(start, token.index)
    const colon = text.indexOf(':')
    if (token[0] === '{') {
      within.push(text.trim())
      blocks.push(text.trim())
    } else if (colon > 0 && !text.trim().startsWith('@'))
      declarations.push({
        file,
        line: css.slice(0, start + text.search(/\S/)).split('\n').length,
        within: [...within],
        prop: text.slice(0, colon).trim(),
        value: text
          .slice(colon + 1)
          .trim()
          .replace(/\s+/g, ' '),
      })
    if (token[0] === '}') within.pop()
    start = token.index + 1
  }
  return { declarations, blocks }
}

const sheets = readdirSync('src', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.css'))
  .map((entry) => join(entry.parentPath, entry.name))
  .sort()
  .map((file) => ({ file, ...read(file) }))
const all = sheets.flatMap((sheet) => sheet.declarations)

const say = ({ file, line, prop, value }: Declaration) => `${file}:${line} ${prop}: ${value}`
const insideReduce = ({ within }: Declaration) =>
  within.some((block) => /prefers-reduced-motion:\s*reduce/.test(block))
const isMotion = ({ prop }: Declaration) =>
  /^(transition|animation)(-duration|-timing-function)?$/.test(prop)

// Lo que cambia de tamaño y no puede ir con transform, fuera del flujo de la página (DESIGN.md,
// Motion): la píldora de las pestañas de la cuenta, el fondo y la marca de las escenas de la
// cabecera y el panel del menú de la cuenta.
const SIZED = [
  'src/components/members/members.css width',
  'src/components/site/scenes/scenes.css width',
  'src/components/site/scenes/scenes.css height',
  'src/components/site/site.css min-height',
]

describe('movimiento', () => {
  it('nada anima su tamaño ni su sitio, salvo lo apuntado', () => {
    const moved = all
      .filter(({ prop }) => /^transition(-property)?$/.test(prop))
      .flatMap(({ file, value }) =>
        [
          ...value.matchAll(
            /(?:^|, ?)((?:min-|max-)?(?:width|height)|top|right|bottom|left|margin[\w-]*|padding[\w-]*)(?= |,|$)/g,
          ),
        ].map(([, prop]) => `${file} ${prop}`),
      )
    expect(moved).toEqual(SIZED)
  })

  it('ningún componente repite la regla de movimiento reducido', () => {
    const repeated = all.filter(
      (d) =>
        d.file !== GLOBALS && isMotion(d) && insideReduce(d) && /^none\b|0\.01ms/.test(d.value),
    )
    expect(repeated.map(say)).toEqual([])
  })

  it('la regla de globals.css alcanza a todos los elementos y a los plegables', () => {
    const selectors = all
      .filter((d) => d.file === GLOBALS && insideReduce(d))
      .filter((d) => d.prop === 'transition-duration' && d.value === '0.01ms !important')
      .flatMap((d) => d.within.at(-1)?.split(/,\s*/) ?? [])
    expect(selectors).toEqual(['*', '*::before', '*::after', '*::backdrop', '*::details-content'])
  })

  it('las duraciones y las curvas con token no se repiten a mano', () => {
    const tokens = all
      .filter((d) => d.file === THEME && /^--(duration-|ease-[a-z])/.test(d.prop))
      .map((d) => d.value.replace(/\s+/g, ''))
    expect(tokens).toContain('150ms')
    const literal = all.filter((d) => {
      if (!isMotion(d)) return false
      return d.value.split(/,(?![^(]*\))/).some((part) => {
        // Solo el primer tiempo: el segundo es una espera, no una duración.
        const time = /(?<![\w.-])[\d.]+m?s\b|var\(--duration-[a-z]+\)/.exec(part)?.[0] ?? ''
        const curve = /cubic-bezier\([^)]*\)/.exec(part)?.[0].replace(/\s+/g, '') ?? ''
        return tokens.includes(time) || tokens.includes(curve)
      })
    })
    expect(literal.map(say)).toEqual([])
  })

  it('no hay dos animaciones con el mismo nombre', () => {
    const names = sheets.flatMap(({ blocks }) => blocks.filter((b) => b.startsWith('@keyframes ')))
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([])
  })
})
