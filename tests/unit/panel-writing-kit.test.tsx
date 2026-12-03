// @vitest-environment happy-dom
import type { Field } from 'payload'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Las piezas comunes de la segunda ronda del panel (odd/tasks/panel-escritura.md, T1): pestañas
// con su línea de ayuda, «Datos técnicos» plegado, la tarjeta «Se ve en», el aviso de DofusDB y
// las opciones explicadas. Ninguna cambia lo guardado.

const form = vi.hoisted(() => ({
  values: {} as Record<string, unknown>,
  setValue: vi.fn(),
  disabled: false,
}))

vi.mock('@payloadcms/ui', () => ({
  useField: ({ path }: { path: string }) => ({
    value: form.values[path],
    setValue: (value: unknown) => {
      form.values[path] = value
      form.setValue(path, value)
    },
    disabled: form.disabled,
  }),
  useFormFields: (selector: (state: [Record<string, { value: unknown }>]) => unknown) =>
    selector([
      Object.fromEntries(Object.entries(form.values).map(([key, value]) => [key, { value }])),
    ]),
}))

const { placeInTabs, foldTechnical } = await import('@/collections/field-tabs')
const { contextShows } = await import('@/lib/admin/doc-context')
const { DocContext } = await import('@/components/admin/DocContext')
const { PanelNote } = await import('@/components/admin/PanelNote')
const { OptionCards } = await import('@/components/admin/OptionCards')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const text = (name: string): Field => ({ name, type: 'text' })

describe('placeInTabs con ayuda', () => {
  it('la línea de ayuda de cada pestaña va en admin.description; sin ella, no hay admin', () => {
    const tabs = placeInTabs(
      [text('a'), text('b')],
      [
        { label: 'Pasos', description: 'Los pasos en el orden en que se juegan.', names: ['a'] },
        { label: 'Ajustes', names: ['b'] },
      ],
    ).tabs
    expect(tabs[0]).toMatchObject({
      label: 'Pasos',
      admin: { description: 'Los pasos en el orden en que se juegan.' },
    })
    expect(tabs[1]).not.toHaveProperty('admin')
  })
})

describe('foldTechnical', () => {
  it('pliega los campos en un desplegable cerrado que no cambia lo guardado', () => {
    const fold = foldTechnical('orden y dirección', [text('order'), text('slug')])
    expect(fold).toMatchObject({
      type: 'collapsible',
      label: 'Datos técnicos: orden y dirección',
      admin: { initCollapsed: true },
    })
    expect(fold).not.toHaveProperty('name')
    expect(fold.fields.map((f) => ('name' in f ? f.name : null))).toEqual(['order', 'slug'])
  })

  it('sin detalle, se llama solo «Datos técnicos»', () => {
    expect(foldTechnical(undefined, [text('x')]).label).toBe('Datos técnicos')
  })
})

describe('contextShows', () => {
  const shows = [
    { text: 'su página {path}', path: '/{slug}' },
    { text: 'el índice {path}', path: '/checklists' },
    { text: 'el menú Dofus' },
  ]

  it('pone la dirección del documento en los enlaces que la usan', () => {
    expect(contextShows(shows, 'checklist-nebuloso')).toEqual([
      { text: 'su página /checklist-nebuloso', href: '/checklist-nebuloso' },
      { text: 'el índice /checklists', href: '/checklists' },
      { text: 'el menú Dofus' },
    ])
  })

  it('sin dirección todavía, deja fuera lo que depende de ella', () => {
    expect(contextShows(shows, '  ')).toEqual([
      { text: 'el índice /checklists', href: '/checklists' },
      { text: 'el menú Dofus' },
    ])
  })
})

let root: Root
let host: HTMLElement
beforeEach(() => {
  form.values = {}
  form.setValue.mockClear()
  form.disabled = false
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('DocContext', () => {
  it('dice qué es el documento y enlaza dónde se ve, con su dirección', () => {
    form.values.slug = 'frigost'
    act(() =>
      root.render(
        <DocContext
          kind="Metalogro"
          where="Agrupa logros. En /metalogros es una tarjeta que abre un panel."
          shows={[
            { text: '/metalogros', path: '/metalogros' },
            { text: '{path} abre su panel', path: '/{slug}' },
          ]}
        />,
      ),
    )
    expect(host.textContent).toContain('Metalogro')
    expect(host.textContent).toContain('Agrupa logros.')
    expect(host.textContent).toContain('Se ve en:')
    const links = [...host.querySelectorAll('a')]
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['/metalogros', '/metalogros'],
      ['/frigost abre su panel', '/frigost'],
    ])
    expect(links.every((a) => a.target === '_blank' && a.rel.includes('noopener'))).toBe(true)
  })

  it('lee la dirección de otro campo cuando el documento no la guarda en slug', () => {
    form.values.path = 'frigost/como-llegar'
    act(() =>
      root.render(
        <DocContext kind="Página" slugPath="path" shows={[{ text: '{path}', path: '/{slug}' }]} />,
      ),
    )
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/frigost/como-llegar')
  })
})

describe('PanelNote', () => {
  it('enseña el título y el texto como una nota, no como alerta', () => {
    act(() =>
      root.render(
        <PanelNote
          title="Todo esto lo trae DofusDB."
          text="Lo único que escribes tú es la corrección."
        />,
      ),
    )
    const note = host.querySelector('[role="note"]')
    expect(note?.textContent).toBe(
      'Todo esto lo trae DofusDB. Lo único que escribes tú es la corrección.',
    )
  })
})

describe('OptionCards', () => {
  const field = {
    name: 'section',
    label: 'Sección del índice',
    type: 'select' as const,
    options: [
      { value: 'stories', label: 'Misiones generales e historias' },
      { value: 'zones', label: 'Zonas' },
    ],
    admin: { description: 'Dónde sale la tarjeta en /metalogros.' },
  }
  const cards = {
    zones: { help: 'De la A a la Z, sola.', was: 'Grupo del índice' },
    stories: { help: 'En el orden que les des.' },
  }

  it('cada opción es un botón con su etiqueta, su ayuda y la marcada pulsada', () => {
    form.values.section = 'zones'
    act(() => root.render(<OptionCards field={field} path="section" cards={cards} />))
    const buttons = [...host.querySelectorAll('button')]
    expect(buttons.map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['Misiones generales e historiasEn el orden que les des.', 'false'],
      ['ZonasDe la A a la Z, sola.Antes: «Grupo del índice»', 'true'],
    ])
    expect(host.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(
      'Sección del índice',
    )
    expect(host.textContent).toContain('Dónde sale la tarjeta en /metalogros.')
  })

  it('pulsar una opción escribe su valor en el campo', () => {
    form.values.section = 'zones'
    act(() => root.render(<OptionCards field={field} path="section" cards={cards} />))
    act(() => host.querySelector('button')!.click())
    expect(form.setValue).toHaveBeenCalledWith('section', 'stories')
  })

  it('en una casilla, las dos opciones son «sí» y «no»', () => {
    form.values.pageQuests = true
    act(() =>
      root.render(
        <OptionCards
          field={{ name: 'pageQuests', label: 'Qué misiones enseña', type: 'checkbox' }}
          path="pageQuests"
          cards={{
            true: { title: 'Las de su página de logro', help: 'Si allí cambian, aquí también.' },
            false: { title: 'Otras que elijo', help: 'Eliges tú las misiones.' },
          }}
        />,
      ),
    )
    const buttons = [...host.querySelectorAll('button')]
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    act(() => buttons[1].click())
    expect(form.setValue).toHaveBeenCalledWith('pageQuests', false)
  })

  it('de solo lectura, no deja cambiar', () => {
    form.values.section = 'zones'
    act(() => root.render(<OptionCards field={field} path="section" cards={cards} readOnly />))
    expect([...host.querySelectorAll('button')].every((b) => b.disabled)).toBe(true)
  })
})
