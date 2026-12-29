// @vitest-environment happy-dom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Character } from '@/components/members/personaje/CharacterForm'
import { ImportOffer } from '@/components/members/personaje/ImportOffer'
import { PersonajeCard } from '@/components/members/personaje/PersonajeCard'
import { WelcomeEditor } from '@/components/members/personaje/WelcomeEditor'
import { PICK_CHARACTER_EVENT } from '@/lib/checklists/progress/character'
import { importHref } from '@/lib/members/client/character'
import { SERVERS } from '@/lib/members/servers'
import { subscribe } from '@/lib/site/me'

// El personaje (S1-S5): la tarjeta de /cuenta/personaje con un solo «Editar personaje», el
// formulario con nombre, servidor, sexo y clase, y la primera vez con su vista previa. El
// servidor manda; los errores salen en español y no se pierde lo escrito.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const CHARACTER: Character = {
  id: '3f0c2f0e-6e0a-4d8e-9d52-5b8d1a2c7e11',
  name: 'Lin',
  isDefault: true,
  breedId: 4,
  gender: 'f',
  server: 'Tal Kasha',
}
const PLACEHOLDER: Character = {
  ...CHARACTER,
  name: 'Principal',
  breedId: null,
  gender: null,
  server: null,
}

/** La tarjeta con su personaje guardado fuera, como en la lista. */
function Card({ initial, locked }: { initial: Character | null; locked?: boolean }) {
  const [character, setCharacter] = useState(initial)
  return (
    <PersonajeCard
      character={character}
      locked={locked}
      onSaved={(next, card) => {
        setCharacter(next)
        card.close()
        card.announce()
      }}
    />
  )
}

let host: HTMLElement
let root: Root
const fetchMock = vi.fn()

const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector)
/** Un botón visible (el formulario cerrado va dentro de un `hidden`). */
const button = (label: string) =>
  [...host.querySelectorAll('button')].find(
    (b) =>
      (b.getAttribute('aria-label') ?? b.textContent) === label &&
      !b.closest('[hidden]') &&
      !b.hidden,
  )
const visible = (selector: string) =>
  [...host.querySelectorAll<HTMLElement>(selector)].filter((el) => !el.closest('[hidden]'))
const nameInput = () => visible('input.mb-input')[0] as HTMLInputElement
const serverSelect = () => visible('select')[0] as HTMLSelectElement
const radio = (name: string) =>
  visible('input[type="radio"]').find(
    (r) =>
      (r as HTMLInputElement).getAttribute('aria-label') === name ||
      r.closest('label')?.textContent === name,
  ) as HTMLInputElement

async function click(el: Element | null | undefined) {
  await act(async () => (el as HTMLElement).click())
}

async function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
    )
  })
}

async function submit() {
  await act(async () => {
    visible('form')[0]!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

function reply(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  )
}

const sentBody = (call = 0) =>
  JSON.parse(String((fetchMock.mock.calls[call] as [string, RequestInit])[1].body)) as unknown

/** Cuántas veces se avisó a la cabecera de que la cuenta cambió (AccountSlot vuelve a pedir /api/me). */
let announced = 0
let stopListening = () => {}
const onAnnounce = () => {
  announced += 1
}

beforeEach(() => {
  announced = 0
  stopListening = subscribe(onAnnounce)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  stopListening()
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

describe('PersonajeCard con personaje', () => {
  const render = (initial: Character = CHARACTER) =>
    act(async () => root.render(<Card initial={initial} />))

  it('está de cuerpo entero, con el nombre, la clase y el servidor (S5)', async () => {
    await render()
    const img = $<HTMLImageElement>('.mb-char__view .mb-char__figure img')!
    expect(img.getAttribute('src')).toBe('/img/game/cuerpos/sram-mujer.avif')
    expect($('.mb-char__name')?.textContent).toBe('Lin')
    expect($('.mb-char__breed')?.textContent).toBe('Sram')
    expect($('.mb-char__server')?.textContent).toBe('Tal Kasha')
  })

  it('en una lista larga sale solo la cabeza', async () => {
    await act(async () =>
      root.render(<PersonajeCard character={CHARACTER} dense onSaved={() => {}} />),
    )
    expect($('.mb-char__figure img')?.getAttribute('src')).toBe('/img/game/cabezas/sram-mujer.webp')
  })

  it('con varios, la figura es el botón para jugar con él, y dice cuál es el activo', async () => {
    const asked = vi.fn((event: Event) => event.preventDefault())
    window.addEventListener(PICK_CHARACTER_EVENT, asked)
    await act(async () =>
      root.render(<PersonajeCard character={CHARACTER} active={false} onSaved={() => {}} />),
    )
    await click(button('Jugar con Lin'))
    expect((asked.mock.calls[0]![0] as CustomEvent).detail).toEqual({ id: CHARACTER.id })
    expect(button('Jugar con Lin')?.getAttribute('aria-pressed')).toBe('false')

    await act(async () =>
      root.render(<PersonajeCard character={CHARACTER} active onSaved={() => {}} />),
    )
    expect(button('Jugar con Lin')?.getAttribute('aria-pressed')).toBe('true')
    expect($('.mb-char__breed')?.textContent).toBe('Sram · Activo')
    window.removeEventListener(PICK_CHARACTER_EVENT, asked)
  })

  it('al editar, la figura y el nombre siguen a lo que se elige, y Cancelar los devuelve', async () => {
    await render()
    await click(button('Editar personaje'))
    await setValue(nameInput(), 'Aria')
    await click(radio('Hombre'))
    await click(radio('Ocra'))
    const preview = $('.mb-char__preview')!
    expect(preview.textContent).toBe('Aria')
    expect(preview.querySelector('img')?.getAttribute('src')).toBe(
      '/img/game/cuerpos/ocra-hombre.avif',
    )
    await click(button('Cancelar'))
    expect($('.mb-char__figure img')?.getAttribute('src')).toBe('/img/game/cuerpos/sram-mujer.avif')
  })

  it('un solo botón «Editar personaje» abre el formulario completo con lo guardado (S4)', async () => {
    await render()
    expect(button('Cambiar nombre')).toBeUndefined()
    expect(button('Cambiar avatar')).toBeUndefined()
    expect($<HTMLElement>('#mb-char-editor')?.hidden).toBe(true)

    await click(button('Editar personaje'))

    expect($<HTMLElement>('#mb-char-editor')?.hidden).toBe(false)
    expect(nameInput().value).toBe('Lin')
    expect(document.activeElement).toBe(nameInput())
    expect(serverSelect().value).toBe('Tal Kasha')
    expect(radio('Mujer').checked).toBe(true)
    expect(radio('Sram').checked).toBe(true)
    expect(visible('.mb-breed')).toHaveLength(20)
    expect(button('Editar personaje')).toBeUndefined()
  })

  it('el selector de servidor trae los servidores de la lista', async () => {
    await render()
    await click(button('Editar personaje'))
    const options = [...serverSelect().options].map((o) => o.value)
    expect(options).toEqual(['', ...SERVERS])
  })

  it('cambiar el sexo cambia las cabezas de la rejilla de clases', async () => {
    await render()
    await click(button('Editar personaje'))
    await click(radio('Hombre'))
    const sram = visible('.mb-breed').find((b) => b.textContent === 'Sram')!
    expect(sram.querySelector('img')?.getAttribute('src')).toBe(
      '/img/game/cabezas/sram-hombre.webp',
    )
  })

  it('«Guardar» manda todo en un PATCH, cierra y avisa', async () => {
    await render()
    await click(button('Editar personaje'))
    await setValue(nameInput(), '  Lin la Sram ')
    await setValue(serverSelect(), 'Dakal')
    await click(radio('Hombre'))
    await click(radio('Belíade'))
    reply(200, {
      profile: { ...CHARACTER, name: 'Lin la Sram', server: 'Dakal', gender: 'm', breedId: 21 },
    })

    await submit()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`/api/personajes/${CHARACTER.id}`)
    expect(init.method).toBe('PATCH')
    expect(sentBody()).toEqual({ name: 'Lin la Sram', server: 'Dakal', gender: 'm', breedId: 21 })
    expect($<HTMLElement>('#mb-char-editor')?.hidden).toBe(true)
    expect($('.mb-char__name')?.textContent).toBe('Lin la Sram')
    expect($('.mb-char__server')?.textContent).toBe('Dakal')
    expect($('.mb-char__figure img')?.getAttribute('src')).toBe(
      '/img/game/cuerpos/beliade-hombre.avif',
    )
    expect($('[role="status"]')?.textContent).toBe('Personaje guardado.')
    expect(document.activeElement).toBe(button('Editar personaje'))
    expect(announced).toBe(1)
  })

  it('«Cancelar» cierra sin mandar nada y descarta lo escrito', async () => {
    await render()
    await click(button('Editar personaje'))
    await setValue(nameInput(), 'Otro')
    await click(button('Cancelar'))

    expect(fetchMock).not.toHaveBeenCalled()
    expect($<HTMLElement>('#mb-char-editor')?.hidden).toBe(true)
    expect(document.activeElement).toBe(button('Editar personaje'))
    await click(button('Editar personaje'))
    expect(nameInput().value).toBe('Lin')
  })

  it('un error del servidor sale en español, junto a su campo, y conserva lo escrito', async () => {
    await render()
    await click(button('Editar personaje'))
    await setValue(nameInput(), 'Lin')
    reply(400, { error: 'invalid_name' })

    await submit()

    const alert = $('[role="alert"]')!
    expect(alert.textContent).toContain('entre 1 y 40')
    expect(nameInput().getAttribute('aria-invalid')).toBe('true')
    expect(nameInput().getAttribute('aria-describedby')).toContain(alert.id)
    expect(document.activeElement).toBe(nameInput())
    expect($<HTMLElement>('#mb-char-editor')?.hidden).toBe(false)
    // Nada cambió en la cuenta: la cabecera no vuelve a pedir /api/me.
    expect(announced).toBe(0)
  })

  it('si el servidor dice que falta el servidor del personaje, sale junto a su campo', async () => {
    await render()
    await click(button('Editar personaje'))
    reply(400, { error: 'missing_server' })

    await submit()

    const alert = $('[role="alert"]')!
    expect(alert.textContent).toContain('Escoge el servidor de tu personaje.')
    expect($('select')?.getAttribute('aria-describedby')).toContain(alert.id)
    expect(document.activeElement).toBe($('select'))
  })

  it('sin sesión (401) o con demasiados intentos (429) lo dice sin cerrar', async () => {
    await render()
    await click(button('Editar personaje'))
    reply(401, {})
    await submit()
    expect($('[role="alert"]')?.textContent).toContain('Tu sesión terminó')
    reply(429, { error: 'rate_limited' })
    await submit()
    expect($('[role="alert"]')?.textContent).toContain('Demasiados intentos')
  })
})

describe('PersonajeCard sin personaje creado (S3)', () => {
  it('con el provisional sin clase, el formulario sale abierto para crearlo (PATCH)', async () => {
    await act(async () => root.render(<Card initial={PLACEHOLDER} />))
    expect($<HTMLElement>('#mb-char-editor')?.hidden).toBe(false)
    expect(button('Crear personaje')).toBeDefined()
    expect(button('Cancelar')).toBeUndefined()
    expect(button('Editar personaje')).toBeUndefined()
  })

  it('sin ningún perfil crea con POST y, sin servidor o sin clase, avisa antes de mandar', async () => {
    await act(async () => root.render(<Card initial={null} />))
    await setValue(nameInput(), 'Aria')
    await submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect($('[role="alert"]')?.textContent).toBe('Escoge el servidor de tu personaje.')
    expect(document.activeElement).toBe(serverSelect())

    await setValue(serverSelect(), 'Brial')
    await submit()
    expect($('[role="alert"]')?.textContent).toBe('Escoge la clase de tu personaje.')

    await click(radio('Feca'))
    reply(201, {
      profile: { ...CHARACTER, name: 'Aria', server: 'Brial', gender: 'm', breedId: 1 },
    })
    await submit()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/personajes')
    expect(init.method).toBe('POST')
    expect(sentBody()).toEqual({ name: 'Aria', server: 'Brial', gender: 'm', breedId: 1 })
    expect($('.mb-char__name')?.textContent).toBe('Aria')
    expect(button('Editar personaje')).toBeDefined()
    // La cabecera deja de ofrecer «Crea tu personaje» sin recargar la página.
    expect(announced).toBe(1)
  })
})

describe('WelcomeEditor y el alta (ANA-1)', () => {
  it('llegando de un alta con Discord cuenta signup_done una vez y quita `alta` de la URL', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    window.history.replaceState(null, '', '/cuenta/bienvenida?next=%2Fguias&alta=discord')
    await act(async () =>
      root.render(
        <WelcomeEditor
          theme="amakna"
          initial={null}
          next="/guias"
          premium={false}
          signup="discord"
        />,
      ),
    )
    await act(async () =>
      root.render(
        <WelcomeEditor
          theme="amakna"
          initial={null}
          next="/guias"
          premium={false}
          signup="discord"
        />,
      ),
    )
    expect(taTrack.mock.calls).toEqual([['signup_done', { method: 'discord' }]])
    expect(window.location.search).toBe('?next=%2Fguias')
    delete window.taTrack
  })

  it('sin alta no cuenta nada', async () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    await act(async () =>
      root.render(<WelcomeEditor theme="amakna" initial={null} next="/guias" premium={false} />),
    )
    expect(taTrack).not.toHaveBeenCalled()
    delete window.taTrack
  })
})

describe('WelcomeEditor (S3)', () => {
  const assign = vi.fn()

  beforeEach(() => {
    assign.mockReset()
    vi.stubGlobal('location', { ...window.location, assign })
  })

  const voice = () => $('.mb-room__voice')
  const figure = () => $('.mb-hello__who img')?.getAttribute('src')
  const blank = (props = {}) =>
    act(async () =>
      root.render(
        <WelcomeEditor theme="amakna" initial={null} next="/guias" premium={false} {...props} />,
      ),
    )

  it('la sala es la vista previa: Torrente-Arcano pregunta y el personaje cae en ella', async () => {
    await blank()
    expect($('.mb-hello__room')?.getAttribute('aria-hidden')).toBe('true')
    expect($('.mb-room')?.getAttribute('data-party')).toBe('0')
    expect($('.mb-room__spot')).not.toBeNull()
    expect(voice()?.textContent).toContain('¿Con quién juegas?')

    await click(radio('Mujer'))
    await click(radio('Ocra'))
    expect(figure()).toBe('/img/game/cuerpos/ocra-mujer.avif')
    expect($('.mb-room__spot')).toBeNull()
    expect(voice()?.textContent).toBe('¿Y cómo se llama?')

    await setValue(nameInput(), 'A')
    const hello = voice()
    expect(hello?.textContent).toBe('¡Hola, A!')
    await setValue(nameInput(), 'Aria')
    expect(voice()?.textContent).toBe('¡Hola, Aria!')
    // Con cada letra no vuelve a entrar.
    expect(voice()).toBe(hello)

    await click(radio('Hombre'))
    expect(figure()).toBe('/img/game/cuerpos/ocra-hombre.avif')
  })

  it('con el nombre y sin clase, sigue preguntando con quién juega', async () => {
    await blank()
    await setValue(nameInput(), 'Aria')
    expect(voice()?.textContent).toContain('¿Con quién juegas?')
    expect(figure()).toBeUndefined()
  })

  it('no saluda por el nombre provisional, que no lo escogió nadie', async () => {
    await blank({ initial: PLACEHOLDER })
    await click(radio('Ocra'))
    expect(voice()?.textContent).toBe('¿Y cómo se llama?')
  })

  it('pinta la cabecera que le da la página junto al formulario', async () => {
    await blank({ children: <h1>Crea tu personaje</h1> })
    expect($('.mb-hello__panel h1')?.textContent).toBe('Crea tu personaje')
    expect($('.mb-hello__panel form')).not.toBeNull()
  })

  it('«Más tarde» lleva a next; «Crear personaje» lo crea y sigue a next', async () => {
    await act(async () =>
      root.render(
        <WelcomeEditor theme="amakna" initial={PLACEHOLDER} next="/guias" premium={false} />,
      ),
    )
    const later = [...host.querySelectorAll('a')].find((a) => a.textContent === 'Más tarde')!
    expect(later.getAttribute('href')).toBe('/guias')

    await setValue(nameInput(), 'Aria')
    await setValue(serverSelect(), 'Salar')
    await click(radio('Ocra'))
    reply(200, { profile: { ...PLACEHOLDER, name: 'Aria', server: 'Salar', breedId: 9 } })
    await submit()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`/api/personajes/${PLACEHOLDER.id}`)
    expect(init.method).toBe('PATCH')
    expect(window.location.assign).toHaveBeenCalledWith('/guias')
  })

  it('con Premium, crearlo pasa por la oferta de importar sus misiones', async () => {
    await act(async () =>
      root.render(<WelcomeEditor theme="amakna" initial={null} next="/guias" premium />),
    )
    await setValue(nameInput(), 'Aria')
    await setValue(serverSelect(), 'Salar')
    await click(radio('Ocra'))
    reply(201, { profile: { ...PLACEHOLDER, id: 'p9', name: 'Aria', server: 'Salar', breedId: 9 } })
    await submit()
    expect(window.location.assign).toHaveBeenCalledWith(
      '/cuenta/bienvenida?importar=p9&next=%2Fguias',
    )
  })
})

describe('ImportOffer (S3)', () => {
  it('el personaje recién creado está en la sala, y las dos salidas llevan a su sitio', async () => {
    await act(async () =>
      root.render(<ImportOffer character={CHARACTER} next="/guias" theme="amakna" />),
    )
    expect($('.mb-room')?.getAttribute('data-view')).toBe('oferta')
    expect($('.mb-hello__who img')?.getAttribute('src')).toBe('/img/game/cuerpos/sram-mujer.avif')
    expect($('.mb-room__voice')?.textContent).toBe('Trae lo que ya hiciste.')
    const links = [...host.querySelectorAll('.mb-hello__panel a')].map((a) => [
      a.textContent,
      a.getAttribute('href'),
    ])
    expect(links).toEqual([
      ['Importar desde Dofus', importHref(CHARACTER.id, '/guias')],
      ['Más tarde', '/guias'],
    ])
  })
})

describe('PersonajeCard sin Premium (S23)', () => {
  it('un personaje bloqueado no tiene «Editar personaje», sino el candado con la frase', async () => {
    await act(async () => root.render(<Card initial={CHARACTER} locked />))

    expect(button('Editar personaje')).toBeUndefined()
    expect($('.mb-ro__btn')?.getAttribute('aria-label')).toBe(
      'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
    )
  })

  it('profile_read_only se muestra con la frase de Premium', async () => {
    await act(async () => root.render(<Card initial={CHARACTER} />))
    await click(button('Editar personaje'))
    reply(403, { error: 'profile_read_only' })

    await submit()

    expect($('[role="alert"]')?.textContent).toBe(
      'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
    )
  })
})
