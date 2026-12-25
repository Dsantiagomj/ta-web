// @vitest-environment happy-dom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, useState } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ScriptForm, SubmitButton, textOf, useTypedBefore } from '@/components/ui/ScriptForm'

// Los formularios que envía JavaScript (DESIGN.md): sin él no se envían, y lo escrito antes de que
// llegue no se pierde.

const sent = vi.fn()
function Name() {
  const [name, setName] = useState('')
  const field = useTypedBefore(name, textOf, setName)
  return (
    <ScriptForm
      onSubmit={(event) => {
        event.preventDefault()
        sent(name)
      }}
    >
      <input ref={field} name="name" value={name} onChange={(e) => setName(e.target.value)} />
      <SubmitButton>Guardar</SubmitButton>
    </ScriptForm>
  )
}

let root: Root | undefined
const host = () => document.querySelector<HTMLElement>('main')!
const button = () => document.querySelector('button')!
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  sent.mockReset()
  document.body.innerHTML = `<main>${renderToString(<Name />)}</main>`
})
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  vi.unstubAllGlobals()
})

describe('ScriptForm', () => {
  it('en el HTML del servidor no se puede enviar, y lleva su método', () => {
    expect(document.querySelector('form')!.getAttribute('method')).toBe('post')
    expect(document.querySelector('form')!.hasAttribute('action')).toBe(false)
    expect(button().type).toBe('submit')
    expect(button().disabled).toBe(true)
    // La marca que lo pinta como siempre.
    expect(button().hasAttribute('data-waiting')).toBe(true)
  })

  it('al llegar React se puede enviar, con lo escrito antes', () => {
    document.querySelector('input')!.value = 'Lin'
    act(() => {
      root = hydrateRoot(host(), <Name />)
    })
    expect(button().disabled).toBe(false)
    expect(button().hasAttribute('data-waiting')).toBe(false)
    act(() => button().click())
    expect(sent).toHaveBeenCalledExactlyOnceWith('Lin')
  })

  it('un botón que el formulario desactiva no se hace pasar por activo', () => {
    const html = renderToString(
      <ScriptForm>
        <SubmitButton disabled>Guardar</SubmitButton>
      </ScriptForm>,
    )
    expect(html).toContain('disabled')
    expect(html).not.toContain('data-waiting')
  })

  it('SubmitButton no vale fuera de un ScriptForm', () => {
    expect(() => renderToString(<SubmitButton>Guardar</SubmitButton>)).toThrow('ScriptForm')
  })
})

type Tag = { name: string; attributes: Map<string, string | null> }

/** Las etiquetas JSX de un archivo. Un atributo con una expresión sale con su código. */
function tagsOf(source: string): Tag[] {
  const file = ts.createSourceFile('a.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const tags: Tag[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningLikeElement(node)) {
      const attributes = new Map<string, string | null>()
      for (const one of node.attributes.properties) {
        if (!ts.isJsxAttribute(one)) continue
        const value = one.initializer
        attributes.set(
          one.name.getText(),
          value ? (ts.isStringLiteral(value) ? value.text : value.getText()) : null,
        )
      }
      tags.push({ name: node.tagName.getText(), attributes })
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return tags
}

/** Los que nacen al pulsar algo, con la página ya lista: les basta su método. */
const AFTER_A_CLICK = [
  'src/components/board/Composer.tsx',
  'src/components/board/PostForm.tsx',
  'src/components/board/ReportBox.tsx',
  'src/components/game/comments/Composer.tsx',
  'src/components/game/comments/ReportForm.tsx',
  'src/components/trades/OfferForm.tsx',
  'src/components/trades/ServerForm.tsx',
  'src/components/trades/TradeSay.tsx',
]

/** Qué le falta a un archivo con formularios que envía JavaScript. */
function missing(file: string, source: string): string[] {
  const tags = tagsOf(source)
  const out: string[] = []
  for (const { name, attributes } of tags) {
    if (name !== 'form') continue
    // Con `action`, a su página o a una acción de servidor. Un buscador solo lleva la búsqueda, y
    // el de un diálogo solo lo cierra.
    if (attributes.has('action') || attributes.get('role') === 'search') continue
    if (attributes.get('method') === 'dialog') continue
    if (!AFTER_A_CLICK.includes(file)) out.push('un <form> que no es ScriptForm')
    else if (attributes.get('method') !== 'post') out.push('un <form> sin método')
  }
  if (!tags.some(({ name }) => name === 'ScriptForm') && !file.includes('components/members/')) {
    return out
  }
  for (const { name, attributes } of tags) {
    const type = attributes.get('type')
    const sends =
      name === 'button'
        ? type !== 'button'
        : name !== 'SubmitButton' && (type === 'submit' || type === 'image')
    if (sends) out.push(`un <${name}> que envía y no es SubmitButton`)
  }
  return out
}

describe('todos los formularios del sitio', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx') && !file.endsWith('ScriptForm.tsx'))
    .map((file) => join('src', file))
    .map((file) => ({ file, source: readFileSync(file, 'utf8') }))

  it('los que envía JavaScript son ScriptForm con SubmitButton', () => {
    expect(files.filter(({ source }) => source.includes('<ScriptForm')).length).toBeGreaterThan(5)
    expect(
      files.flatMap(({ file, source }) => missing(file, source).map((what) => `${file}: ${what}`)),
    ).toEqual([])
  })

  it.each([
    [
      'un <form method="post"> nuevo',
      '<form method="post" onSubmit={x}><button>Ir</button></form>',
    ],
    ['un <form> tras un accept', '<><input accept="image/*" /><form onSubmit={x} />{/* a */}</>'],
    ['un <button> sin tipo', '<ScriptForm><button>Ir</button></ScriptForm>'],
    ['un <input> que envía', '<ScriptForm><input type="submit" /></ScriptForm>'],
    ['otro botón que envía', '<ScriptForm><Button type="submit">Ir</Button></ScriptForm>'],
  ])('avisa de %s', (_, code) => {
    expect(missing('src/components/x/Nuevo.tsx', `export const N = () => ${code}`)).toHaveLength(1)
  })

  it('deja un ScriptForm con su botón, un buscador y una acción de servidor', () => {
    for (const code of [
      '<ScriptForm onSubmit={x}><button type="button" /><SubmitButton>Ir</SubmitButton></ScriptForm>',
      '<form role="search" onSubmit={x} />',
      '<form action={guardar}><button>Ir</button></form>',
    ]) {
      expect(missing('src/components/x/Nuevo.tsx', `export const N = () => ${code}`)).toEqual([])
    }
  })
})
