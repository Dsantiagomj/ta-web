import { describe, expect, it } from 'vitest'

import { modeScript } from '@/lib/theme/mode-script'

type Page = {
  cookie: string
  stored: string | null
  storedTheme?: string | null
  storageThrows?: boolean
  noticeClosed?: string | null
  characters?: string | null
  /** Lo que dice el sistema (`prefers-color-scheme: light`); sin él, no hay matchMedia. */
  prefersLight?: boolean
}

// Ejecuta el script inline con un document y un localStorage falsos. El servidor ya pintó
// Amakna oscuro.
function run(page: Page) {
  const attributes: Record<string, string> = { 'data-mode': 'dark', 'data-theme': 'amakna' }
  const document = {
    cookie: page.cookie,
    documentElement: {
      setAttribute: (name: string, value: string) => {
        attributes[name] = value
      },
      getAttribute: (name: string) => attributes[name] ?? null,
      style: {
        setProperty: (name: string, value: string) => {
          attributes[name] = value
        },
      },
    },
  }
  const query = {
    matches: page.prefersLight ?? false,
    listeners: [] as (() => void)[],
    addEventListener: (_: string, listener: () => void) => query.listeners.push(listener),
  }
  const matchMedia =
    page.prefersLight === undefined
      ? undefined
      : (media: string) => {
          expect(media).toBe('(prefers-color-scheme: light)')
          return query
        }
  const localStorage = {
    getItem: (key: string) => {
      if (page.storageThrows) throw new Error('SecurityError')
      if (key === 'ta-mode') return page.stored
      if (key === 'ta-theme') return page.storedTheme ?? null
      if (key === 'ta-web:notice-closed') return page.noticeClosed ?? null
      if (key === 'ta-web:character') return page.characters ?? null
      return null
    },
  }
  // Un document.cookie de verdad suma cada cookie escrita a las que ya había.
  const jar = { value: page.cookie }
  Object.defineProperty(document, 'cookie', {
    get: () => jar.value,
    set: (cookie: string) => {
      const pair = cookie.split(';')[0]
      jar.value = jar.value ? `${jar.value}; ${pair}` : pair
    },
  })
  new Function('document', 'localStorage', 'matchMedia', modeScript)(
    document,
    localStorage,
    matchMedia,
  )
  return {
    /** El sistema cambia de claro a oscuro o al revés. */
    systemChanges(light: boolean) {
      query.matches = light
      for (const listener of query.listeners) listener()
      return attributes['data-mode']
    },
    attributes,
    mode: attributes['data-mode'],
    pref: attributes['data-mode-pref'],
    theme: attributes['data-theme'],
    cookie: document.cookie,
    js: attributes['data-js'],
    noticeClosed: attributes['data-notice-closed'],
  }
}

describe('modeScript', () => {
  it('con el indicio de sesión marca data-member: la guía guarda sitio a los botones de la cuenta', () => {
    const member = (cookie: string) => run({ cookie, stored: null }).attributes['data-member']
    expect(member('ta-member=1')).toBe('')
    expect(member('ta-theme=arcano; ta-premium=1')).toBe('')
    for (const cookie of ['', 'ta-member=0', 'ta-member=11', 'xta-member=1']) {
      expect(member(cookie), cookie).toBeUndefined()
    }
  })

  it('con Premium y varios personajes marca data-team: la guía guarda sitio a sus caras', () => {
    const team = (cookie: string, characters: string | null) =>
      run({ cookie, stored: null, characters }).attributes['data-team']
    const two = '{"v":1,"active":"a","list":[{"id":"a"},{"id":"b"}]}'
    expect(team('ta-premium=1', two)).toBe('')
    expect(team('ta-member=1', two)).toBeUndefined()
    for (const other of [null, '{', '{"list":[{"id":"a"}]}']) {
      expect(team('ta-premium=1', other), String(other)).toBeUndefined()
    }
  })

  it('con sesión deja en la barra la cara del personaje activo antes de que responda la cuenta', () => {
    const face = (cookie: string, characters: string | null) =>
      run({ cookie, stored: null, characters }).attributes['--acct-face']
    const head = (name: string) => `/img/game/cabezas/${name}.webp`
    const saved = (more = {}) =>
      JSON.stringify({
        v: 1,
        active: 'b',
        list: [
          { id: 'a', head: head('sram-hombre') },
          { id: 'b', head: head('ocra-mujer') },
        ],
        ...more,
      })
    expect(face('ta-member=1', saved())).toBe(`url(${head('ocra-mujer')})`)
    expect(face('ta-premium=1', saved())).toBe(`url(${head('ocra-mujer')})`)
    // Sin sesión, con una imagen subida, sin clase o con algo que no es una cabeza, el hueco solo.
    expect(face('', saved())).toBeUndefined()
    expect(face('ta-member=1', saved({ photo: true }))).toBeUndefined()
    for (const other of [
      null,
      head('../x'),
      'https://otro.sitio/a.webp',
      `${head('a')}) , url(b`,
    ]) {
      const list = [{ id: 'b', head: other }]
      expect(face('ta-member=1', saved({ list })), String(other)).toBeUndefined()
    }
    expect(face('ta-member=1', '{')).toBeUndefined()
  })

  it('marca que hay JavaScript antes del primer pintado (data-js), para la bolsa de la guía', () => {
    expect(run({ cookie: '', stored: null }).js).toBe('')
  })

  it('respeta la cookie, que es lo que ya pintó el servidor', () => {
    expect(run({ cookie: 'ta-mode=light', stored: 'dark' }).mode).toBe('light')
  })

  it('recupera el modo de localStorage si no hay cookie y la vuelve a escribir', () => {
    const result = run({ cookie: '', stored: 'light' })
    expect(result.mode).toBe('light')
    expect(result.cookie).toContain('ta-mode=light')
  })

  it('usa oscuro sin cookie ni localStorage', () => {
    expect(run({ cookie: '', stored: null }).mode).toBe('dark')
  })

  it('ignora valores desconocidos', () => {
    expect(run({ cookie: 'ta-mode=sepia', stored: 'rosa' }).mode).toBe('dark')
  })

  describe('«Sistema» (S7)', () => {
    it('con la cookie system pinta el modo del sistema y lo marca en data-mode-pref', () => {
      expect(run({ cookie: 'ta-mode=system', stored: null, prefersLight: true })).toMatchObject({
        mode: 'light',
        pref: 'system',
      })
      expect(run({ cookie: 'ta-mode=system', stored: null, prefersLight: false })).toMatchObject({
        mode: 'dark',
        pref: 'system',
      })
    })

    it('sigue al sistema si cambia mientras la página está abierta', () => {
      const page = run({ cookie: 'ta-mode=system', stored: null, prefersLight: false })
      expect(page.systemChanges(true)).toBe('light')
      expect(page.systemChanges(false)).toBe('dark')
    })

    it('deja de seguirlo si el visitante escoge un modo (data-mode-pref ya no es system)', () => {
      const page = run({ cookie: 'ta-mode=system', stored: null, prefersLight: false })
      delete page.attributes['data-mode-pref']
      page.attributes['data-mode'] = 'dark'
      expect(page.systemChanges(true)).toBe('dark')
    })

    it('recupera system de localStorage y vuelve a escribir la cookie', () => {
      const page = run({ cookie: '', stored: 'system', prefersLight: true })
      expect(page.mode).toBe('light')
      expect(page.cookie).toContain('ta-mode=system')
    })

    it('sin matchMedia, system pinta oscuro', () => {
      expect(run({ cookie: 'ta-mode=system', stored: null }).mode).toBe('dark')
    })

    it('un modo explícito no marca data-mode-pref', () => {
      expect(run({ cookie: 'ta-mode=light', stored: null, prefersLight: false }).pref).toBe(
        undefined,
      )
    })
  })

  it('no rompe la página si localStorage lanza (modo privado estricto)', () => {
    expect(run({ cookie: '', stored: 'light', storageThrows: true }).mode).toBe('dark')
  })

  it('no toca las metas del <head>: React las compara al hidratar y pintaría otra', () => {
    const touched: string[] = []
    const document = {
      cookie: 'ta-theme=bonta; ta-mode=light',
      documentElement: { setAttribute: () => {} },
      querySelector: (selector: string) => void touched.push(selector),
    }
    new Function('document', 'localStorage', modeScript)(document, { getItem: () => null })
    expect(touched).toEqual([])
  })

  describe('el tema', () => {
    it('respeta la cookie de un tema gratis', () => {
      expect(run({ cookie: 'ta-theme=arcano', stored: null, storedTheme: 'amakna' }).theme).toBe(
        'arcano',
      )
    })

    it('recupera el tema de localStorage si no hay cookie y la vuelve a escribir', () => {
      const result = run({ cookie: 'ta-mode=dark', stored: null, storedTheme: 'arcano' })
      expect(result.theme).toBe('arcano')
      expect(result.cookie).toContain('ta-theme=arcano')
    })

    it('deja Amakna sin cookie ni localStorage', () => {
      expect(run({ cookie: '', stored: null }).theme).toBe('amakna')
    })

    it('nunca pone un tema desconocido: se queda el del servidor', () => {
      expect(run({ cookie: '', stored: null, storedTheme: 'frigost' }).theme).toBe('amakna')
      expect(run({ cookie: 'ta-theme=arcanox', stored: null }).theme).toBe('amakna')
    })

    it('no rompe la página si localStorage lanza', () => {
      const result = run({ cookie: '', stored: null, storedTheme: 'arcano', storageThrows: true })
      expect(result.theme).toBe('amakna')
    })
  })

  describe('un tema de Premium', () => {
    it('sin la pista de Premium no se pinta, pero la elección se guarda', () => {
      for (const theme of ['bonta', 'brakmar', 'ocre']) {
        const result = run({ cookie: `ta-theme=${theme}`, stored: null })
        expect(result.theme).toBe('amakna')
        expect(result.cookie).toContain(`ta-theme=${theme}`)
        expect(result.attributes['data-premium']).toBeUndefined()
      }
    })

    it('con la pista de Premium se pinta antes del primer pintado y marca data-premium', () => {
      const result = run({ cookie: 'ta-premium=1; ta-theme=ocre', stored: null })
      expect(result.theme).toBe('ocre')
      expect(result.attributes['data-premium']).toBe('')
    })

    it('la pista sola no cambia un tema gratis ni el de por defecto', () => {
      expect(run({ cookie: 'ta-theme=arcano; ta-premium=1', stored: null }).theme).toBe('arcano')
      const none = run({ cookie: 'ta-premium=1', stored: null })
      expect(none.theme).toBe('amakna')
      expect(none.attributes['data-premium']).toBe('')
    })

    it('desde localStorage, sin pista, guarda la elección en la cookie y deja Amakna', () => {
      const result = run({ cookie: 'ta-mode=dark', stored: null, storedTheme: 'brakmar' })
      expect(result.theme).toBe('amakna')
      expect(result.cookie).toContain('ta-theme=brakmar')
    })

    it('solo vale la pista exacta «1»', () => {
      for (const hint of ['ta-premium=0', 'ta-premium=', 'ta-premium=11', 'xta-premium=1']) {
        const result = run({ cookie: `${hint}; ta-theme=bonta`, stored: null })
        expect(result.theme, hint).toBe('amakna')
        expect(result.attributes['data-premium'], hint).toBeUndefined()
      }
    })
  })

  describe('el aviso de la portada cerrado', () => {
    it('marca el aviso que el visitante cerró, para esconderlo antes del primer pintado', () => {
      expect(run({ cookie: '', stored: null, noticeClosed: 'k3x9a' }).noticeClosed).toBe('k3x9a')
    })

    it('sin aviso cerrado, o con un valor raro, no marca nada', () => {
      expect(run({ cookie: '', stored: null }).noticeClosed).toBeUndefined()
      expect(run({ cookie: '', stored: null, noticeClosed: '"] *{x' }).noticeClosed).toBeUndefined()
    })

    it('no rompe la página si localStorage lanza', () => {
      const result = run({ cookie: '', stored: null, noticeClosed: 'k3x9a', storageThrows: true })
      expect(result.noticeClosed).toBeUndefined()
    })
  })
})
