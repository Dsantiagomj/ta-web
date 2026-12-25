// @vitest-environment happy-dom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, useState } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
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

/** Las etiquetas de apertura `<tag …>` de un archivo, con sus atributos. */
function openings(source: string, tag: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
  return [...code.matchAll(new RegExp(`<${tag}(?=[\\s>])`, 'g'))].map(({ index }) => {
    let depth = 0
    for (let end = index; end < code.length; end++) {
      if (code[end] === '{') depth++
      else if (code[end] === '}') depth--
      else if (code[end] === '>' && depth === 0) return code.slice(index, end + 1)
    }
    return code.slice(index)
  })
}

describe('todos los formularios del sitio', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx') && !file.endsWith('ScriptForm.tsx'))
    .map((file) => join('src', file))
    .map((file) => ({ file, source: readFileSync(file, 'utf8') }))

  it('los que envía JavaScript llevan método', () => {
    const loose = files.flatMap(({ file, source }) =>
      openings(source, 'form')
        // Con `action`, a su página o a una acción de servidor. Un buscador solo lleva la búsqueda.
        .filter((tag) => !/\saction=|\smethod="(post|dialog)"|\srole="search"/.test(tag))
        .map((tag) => `${file}: ${tag}`),
    )
    expect(loose).toEqual([])
  })

  it('los de la cuenta son ScriptForm con SubmitButton', () => {
    const members = files.filter(({ file }) => file.includes('components/members/'))
    expect(members.filter(({ source }) => source.includes('<ScriptForm')).length).toBeGreaterThan(5)
    const raw = members.flatMap(({ file, source }) =>
      [
        ...openings(source, 'form'),
        ...openings(source, 'button').filter((tag) => !/\stype="button"/.test(tag)),
      ].map((tag) => `${file}: ${tag}`),
    )
    expect(raw).toEqual([])
  })
})
