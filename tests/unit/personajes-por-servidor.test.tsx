// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Character } from '@/components/members/personaje/CharacterForm'
import { PersonajesList } from '@/components/members/personaje/PersonajesList'
import { CHARACTER_KEY, writeCharacters } from '@/lib/checklists/progress/character'

// /cuenta/personaje agrupada por servidor: un título por servidor y sus tarjetas debajo, solo
// si hay más de un grupo. Al cambiar el servidor o crear un personaje, la tarjeta pasa a su grupo
// sin recargar y sin volver a montarse: no se pierden el foco, el aviso ni otro borrador abierto.

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mk = (id: string, name: string, server: string | null, isDefault = false): Character => ({
  id,
  name,
  isDefault,
  breedId: 4,
  gender: 'f',
  server,
})
const LIN = mk('a', 'Lin', 'Tal Kasha', true)
const MULA = mk('b', 'Mula', 'Dakal')
const TOFU = mk('c', 'Tofu', 'Tal Kasha')
const VIEJO = mk('d', 'Viejo', null)

let host: HTMLElement
let root: Root
const fetchMock = vi.fn()

const $ = <T extends Element>(selector: string, from: Element = host) =>
  from.querySelector<T>(selector)
const $$ = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)]
/** Los títulos de servidor y los nombres, en el orden en que se leen. */
const outline = () =>
  $$('.mb-chars__server, .mb-char__name').map((el) =>
    el.matches('.mb-chars__server') ? `# ${el.textContent}` : el.textContent,
  )
const card = (name: string) =>
  $$('.mb-char').find((el) => $('.mb-char__name', el)?.textContent === name)!
const button = (label: string, from: Element = host) =>
  [...from.querySelectorAll('button')].find(
    (b) =>
      (b.getAttribute('aria-label') ?? b.textContent) === label &&
      !b.closest('[hidden]') &&
      !b.hidden,
  )
const click = (el: Element | null | undefined) => act(async () => (el as HTMLElement).click())

async function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
    )
  })
}

/** Edita el personaje y lo guarda con lo que deje el servidor. */
async function save(name: string, next: Character) {
  const el = card(name)
  await click(button('Editar personaje', el))
  await setValue($<HTMLSelectElement>('select', el)!, next.server ?? '')
  fetchMock.mockResolvedValueOnce(Response.json({ profile: next }))
  await act(async () => {
    $('form', el)!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

const render = (props: Partial<Parameters<typeof PersonajesList>[0]> = {}) =>
  act(async () =>
    root.render(
      <PersonajesList
        initial={[LIN, MULA, TOFU]}
        premium
        lapsed={false}
        writableId={null}
        {...props}
      />,
    ),
  )

/** El personaje activo de este navegador, como lo apunta el menú de la cuenta. */
const activate = (id: string, list = [LIN, MULA, TOFU, VIEJO]) =>
  writeCharacters(window.localStorage, {
    v: 1,
    active: id,
    list: list.map((c) => ({ ...c, head: null, readOnly: false })),
  })

beforeEach(() => {
  window.localStorage.removeItem(CHARACTER_KEY)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  fetchMock.mockReset()
  refresh.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'startViewTransition')
})

describe('PersonajesList por servidor', () => {
  it('un título por servidor con sus personajes debajo', async () => {
    activate('b')
    await render()
    expect(outline()).toEqual(['# Dakal', 'Mula', '# Tal Kasha', 'Lin', 'Tofu'])
  })

  it('sin personaje activo apuntado en el navegador, manda el principal', async () => {
    await render({ initial: [MULA, LIN] })
    expect(outline()).toEqual(['# Tal Kasha', 'Lin', '# Dakal', 'Mula'])
  })

  it('un activo que ya no está en la cuenta tampoco: manda el principal', async () => {
    activate('z', [mk('z', 'De otra cuenta', 'Dakal')])
    await render({ initial: [MULA, LIN] })
    expect(outline()[0]).toBe('# Tal Kasha')
  })

  it('el título es un h3 y los nombres bajan a h4; el servidor no se repite en la tarjeta', async () => {
    await render()
    expect($('.mb-chars__server')?.tagName).toBe('H3')
    expect($$('.mb-char__name').map((el) => el.tagName)).toEqual(['H4', 'H4', 'H4'])
    expect($$('.mb-char__server')).toHaveLength(0)
  })

  it.each([
    ['un servidor', [LIN, TOFU], 2],
    ['un servidor y uno antiguo sin él', [LIN, TOFU, VIEJO], 2],
    ['uno antiguo sin servidor', [VIEJO], 0],
  ])('con %s no hay títulos: la página queda como siempre', async (_, initial, servers) => {
    await render({ initial })
    expect($$('.mb-chars__server')).toHaveLength(0)
    expect($$('.mb-char__name').every((el) => el.tagName === 'H3')).toBe(true)
    expect($$('.mb-char__server')).toHaveLength(servers)
  })

  it('al cambiar de personaje activo, su servidor pasa arriba', async () => {
    activate('a')
    await render()
    expect(outline()[0]).toBe('# Tal Kasha')

    await act(async () => activate('b'))
    expect(outline()).toEqual(['# Dakal', 'Mula', '# Tal Kasha', 'Lin', 'Tofu'])
  })

  it('los bloqueados sin Premium siguen con su candado dentro de su grupo', async () => {
    await render({ premium: false, lapsed: true, writableId: 'a' })
    expect(outline()).toEqual(['# Tal Kasha', 'Lin', 'Tofu', '# Dakal', 'Mula'])
    expect(button('Editar personaje', card('Lin'))).toBeDefined()
    expect(button('Editar personaje', card('Mula'))).toBeUndefined()
    expect($$('.mb-chars__item--locked')).toHaveLength(2)
    expect($('.mb-lock--slot')).not.toBeNull()
  })
})

describe('un personaje antiguo sin servidor', () => {
  const ASK = 'Escoge el servidor de tu personaje.'
  const asks = () =>
    $$('.mb-char')
      .filter((el) => $('.mb-char__view', el)?.textContent?.includes(ASK))
      .map((el) => $('.mb-char__name', el)?.textContent)

  it('va el primero, sin título, y pide el servidor', async () => {
    await render({ initial: [LIN, MULA, TOFU, VIEJO] })
    expect(outline()).toEqual(['Viejo', '# Tal Kasha', 'Lin', 'Tofu', '# Dakal', 'Mula'])
    expect($('.mb-char__name', card('Viejo'))?.tagName).toBe('H3')
    expect(asks()).toEqual(['Viejo'])
    expect(button('Editar personaje', card('Viejo'))).toBeDefined()
  })

  it('también va el primero cuando los demás son de un solo servidor', async () => {
    await render({ initial: [LIN, TOFU, VIEJO] })
    expect(outline()).toEqual(['Viejo', 'Lin', 'Tofu'])
    expect(asks()).toEqual(['Viejo'])
  })

  it('al guardarlo pasa a su grupo, con el foco en su lápiz, y ya no lo pide', async () => {
    await render({ initial: [LIN, MULA, VIEJO] })
    const moved = card('Viejo')
    await save('Viejo', { ...VIEJO, server: 'Dakal' })

    expect(outline()).toEqual(['# Tal Kasha', 'Lin', '# Dakal', 'Mula', 'Viejo'])
    expect(card('Viejo')).toBe(moved)
    expect(asks()).toEqual([])
    expect(document.activeElement).toBe(button('Editar personaje', moved))
    expect($('.mb-char__saved', moved)?.textContent).toBe('Personaje guardado.')
  })

  it('con el formulario abierto no lo repite arriba', async () => {
    await render({ initial: [LIN, VIEJO] })
    await click(button('Editar personaje', card('Viejo')))
    expect(asks()).toEqual([])
  })

  it('a uno bloqueado sin Premium no se lo pide: no se puede editar', async () => {
    await render({ initial: [LIN, VIEJO], premium: false, lapsed: true, writableId: 'a' })
    expect(outline()).toEqual(['Viejo', 'Lin'])
    expect(asks()).toEqual([])
  })

  it('al provisional sin clase tampoco: su formulario ya sale abierto', async () => {
    await render({ initial: [{ ...VIEJO, breedId: null }] })
    expect(host.textContent).not.toContain(ASK)
    expect($<HTMLElement>('.mb-char__editor')?.hidden).toBe(false)
  })
})

describe('PersonajesList al cambiar de servidor', () => {
  it('la tarjeta pasa a su grupo con el foco en el lápiz y el aviso, sin volver a montarse', async () => {
    await render()
    const moved = card('Tofu')
    await save('Tofu', { ...TOFU, server: 'Dakal' })

    expect(outline()).toEqual(['# Tal Kasha', 'Lin', '# Dakal', 'Mula', 'Tofu'])
    expect(card('Tofu')).toBe(moved)
    expect(document.activeElement).toBe(button('Editar personaje', moved))
    expect($('.mb-char__saved', moved)?.textContent).toBe('Personaje guardado.')
  })

  it('el aviso llega cuando la tarjeta ya está en su sitio, para que se anuncie', async () => {
    await render()
    const status = $('.mb-char__saved', card('Tofu'))!
    const placedWhenSaid: boolean[] = []
    // Mientras se mueven las tarjetas, el aviso sigue vacío.
    const list = $('.mb-chars')!
    for (const method of ['appendChild', 'insertBefore'] as const) {
      const place = list[method].bind(list) as (...args: Node[]) => Node
      Object.defineProperty(list, method, {
        value: (...args: Node[]) => {
          placedWhenSaid.push(status.textContent === '')
          return place(...args)
        },
      })
    }
    await save('Tofu', { ...TOFU, server: 'Dakal' })

    expect(placedWhenSaid).not.toHaveLength(0)
    expect(placedWhenSaid.every(Boolean)).toBe(true)
    expect(status.textContent).toBe('Personaje guardado.')
  })

  it('lo demás de la página se pone al día al guardar: la tarjeta de la cuenta y las importaciones', async () => {
    await render()
    expect(refresh).not.toHaveBeenCalled()
    await save('Lin', { ...LIN, name: 'Lina' })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('otro formulario abierto conserva lo escrito', async () => {
    await render()
    await click(button('Editar personaje', card('Mula')))
    const draft = $<HTMLInputElement>('input.mb-input', card('Mula'))!
    await setValue(draft, 'A medias')

    await save('Lin', { ...LIN, server: 'Brial' })

    expect(outline()).toEqual(['# Brial', 'Lin', '# Dakal', 'Mula', '# Tal Kasha', 'Tofu'])
    expect(draft.isConnected).toBe(true)
    expect(draft.value).toBe('A medias')
    expect(draft.closest('[hidden]')).toBeNull()
  })

  it('los títulos aparecen con el segundo servidor y se van con el último', async () => {
    await render({ initial: [LIN, TOFU] })
    await save('Tofu', { ...TOFU, server: 'Dakal' })
    expect(outline()).toEqual(['# Tal Kasha', 'Lin', '# Dakal', 'Tofu'])
    await save('Tofu', TOFU)
    expect(outline()).toEqual(['Lin', 'Tofu'])
    expect(document.activeElement).toBe(button('Editar personaje', card('Tofu')))
  })

  it('un personaje nuevo entra en el grupo de su servidor y el foco vuelve al botón', async () => {
    await render({ initial: [LIN, MULA] })
    await click(button('Crear otro personaje'))
    const form = $$('form').find((f) => !f.closest('[hidden]'))!
    await setValue(form.querySelector('input.mb-input')!, 'Nueva')
    await setValue(form.querySelector('select')!, 'Brial')
    await click(form.querySelector('input[type="radio"][name$="-breed"]'))
    fetchMock.mockResolvedValueOnce(
      Response.json({ profile: mk('n', 'Nueva', 'Brial') }, { status: 201 }),
    )
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(outline()).toEqual(['# Tal Kasha', 'Lin', '# Brial', 'Nueva', '# Dakal', 'Mula'])
    expect(document.activeElement).toBe(button('Crear otro personaje'))
    expect(refresh).toHaveBeenCalledTimes(1)
    expect($('.mb-chars__rest [role="status"]')?.textContent).toBe('Personaje creado.')
  })

  it('el primer personaje, creado en su propia tarjeta, no la vuelve a montar', async () => {
    await render({ initial: [], premium: false })
    const first = $('.mb-char')!
    const form = $('form', first)!
    await setValue($('input.mb-input', form)!, 'Lin')
    await setValue($('select', form)!, 'Tal Kasha')
    await click($('input[type="radio"][name$="-breed"]', form))
    fetchMock.mockResolvedValueOnce(Response.json({ profile: LIN }, { status: 201 }))
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect($('.mb-char')).toBe(first)
    expect(document.activeElement).toBe(button('Editar personaje', first))
    expect($('.mb-char__saved', first)?.textContent).toBe('Personaje guardado.')
    // Ya hay personaje: el candado del hueco sale sin recargar.
    expect($('.mb-lock--slot')).not.toBeNull()
  })
})

describe('PersonajesList y el movimiento', () => {
  const transitions = vi.fn()

  beforeEach(() => {
    transitions.mockReset()
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: ({ update, types }: { update: () => void; types: string[] }) => {
        transitions(types)
        update()
      },
    })
  })

  it('solo hay transición si algo cambia de sitio', async () => {
    await render()
    await save('Lin', { ...LIN, name: 'Lina' })
    expect(transitions).not.toHaveBeenCalled()

    await save('Tofu', { ...TOFU, server: 'Dakal' })
    expect(transitions.mock.calls).toEqual([[['personajes']]])
  })

  it('cambiar de activo solo se mueve si cambia el servidor', async () => {
    activate('a')
    await render()
    await act(async () => activate('c'))
    expect(transitions).not.toHaveBeenCalled()
    await act(async () => activate('b'))
    expect(transitions).toHaveBeenCalledTimes(1)
  })
})
