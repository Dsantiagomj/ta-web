import { globSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { siteShellStrings } from '@/components/site/strings'

// «Saltar al contenido» (SiteHeader) lleva a #contenido en todas las páginas: el <main> de cada
// una lleva ese id. Se leen todos los archivos de src/, así que una página nueva también cuenta.

const header = readFileSync('src/components/site/SiteHeader.tsx', 'utf8')

/** El valor de un atributo escrito tal cual (`id="…"`), o `undefined`. */
function literal(element: ts.JsxOpeningLikeElement, name: string): string | undefined {
  for (const attribute of element.attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || attribute.name.getText() !== name) continue
    const value = attribute.initializer
    if (value && ts.isStringLiteral(value)) return value.text
  }
  return undefined
}

/** Los <main> de un archivo, también los de un componente con `as="main"`. */
function mains(file: string) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const found: { where: string; id: string | undefined }[] = []
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      (node.tagName.getText() === 'main' || literal(node, 'as') === 'main')
    ) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart())
      found.push({ where: `${file}:${line + 1}`, id: literal(node, 'id') })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

const all = globSync('src/**/*.tsx').flatMap(mains)

describe('«Saltar al contenido»', () => {
  it('la cabecera enlaza a #contenido', () => {
    expect(siteShellStrings.skip).toBe('Saltar al contenido')
    expect(header).toContain('href="#contenido"')
  })

  it('el <main> de cada página lleva ese id', () => {
    expect(all.length).toBeGreaterThan(0)
    expect(all.filter(({ id }) => id !== 'contenido').map(({ where }) => where)).toEqual([])
  })
})
