// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'

import { startGroup, type GroupUi } from '@/components/checklist/group-ui'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'
import { emptyProgress, writeProgress } from '@/lib/checklists/progress/store'

// «Checklists en grupo» (PREM-7): la capa del grupo sobre la página de una checklist. El
// servidor de `/api/grupos` es un doble: lo que cuenta es qué pide la capa y qué pinta con cada
// respuesta. Cada uno marca lo suyo: la capa no escribe progreso de nadie.

const character = (id: string, name: string): Character => ({
  id,
  name,
  server: null,
  head: `/img/cabezas/${id}.webp`,
  readOnly: false,
})
const LIN = character('lin', 'Lin')
const KIWI = character('kiwi', 'Kiwi')

const STEP_IDS = ['s1', 's2', 's3', 's4']
const EXPIRES = new Date(Date.now() + 7 * 86_400_000).toISOString()

type Member = {
  profile: string
  name: string
  head: string | null
  owner: boolean
  you: boolean
  done: string[]
}
const member = (id: string, name: string, extra: Partial<Member> = {}): Member => ({
  profile: id,
  name,
  head: `/img/cabezas/${id}.webp`,
  owner: false,
  you: false,
  done: [],
  ...extra,
})
const group = (members: Member[], extra: Record<string, unknown> = {}) => ({
  id: 'g1',
  owner: true,
  paused: false,
  max: 8,
  members,
  invite: { code: 'AbCdEfGh12345678', expiresAt: EXPIRES },
  ...extra,
})

/** El grupo de Lin (creadora) con Tom y Ana. */
const OWNER_GROUP = () =>
  group([
    member('lin', 'Lin', { owner: true, you: true, done: ['s1'] }),
    member('tom', 'Tom', { done: ['s1', 's2', 's3'] }),
    member('ana', 'Ana', { done: [] }),
  ])
/** Kiwi es miembro del grupo de Lin. */
const MEMBER_GROUP = () =>
  group(
    [
      member('lin', 'Lin', { owner: true, done: ['s1'] }),
      member('kiwi', 'Kiwi', { you: true, done: [] }),
    ],
    { owner: false, invite: null },
  )

interface Call {
  url: string
  method: string
  body: unknown
}
let calls: Call[]
/** Lo que responde el servidor a cada llamada; los tests lo cambian. */
let respond: (call: Call) => Response | Promise<Response>

const json = (body: unknown, status = 200) => Response.json(body, { status })
const noContent = () => new Response(null, { status: 204 })

function stubServer() {
  calls = []
  respond = () => json({ premium: true, group: null })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const call: Call = {
        url,
        method: init?.method ?? 'GET',
        body: init?.body ? JSON.parse(init.body as string) : undefined,
      }
      calls.push(call)
      return Promise.resolve(respond(call))
    }),
  )
}
const gets = () => calls.filter((c) => c.method === 'GET')
const writes = () => calls.filter((c) => c.method !== 'GET')

const setCharacters = (active: string, list: Character[]) =>
  writeCharacters(localStorage, { v: 1, active, list })

function page() {
  const rows = STEP_IDS.map(
    (_, i) => `<li class="ck-row" data-n="${i + 1}">
      <input type="checkbox" class="checkbox" data-step-check="${i + 1}">
      <a class="ck-row__b" href="#paso-${i + 1}" data-pick="${i + 1}"><span class="ck-row__n">${i + 1}</span><span class="ck-row__x"><span class="ck-row__t">Paso ${i + 1}</span></span></a>
    </li>`,
  ).join('')
  const steps = STEP_IDS.map(
    (_, i) => `<article class="ck-step" id="paso-${i + 1}" data-step="${i + 1}">
      <div class="ck-dh__main"><div class="ck-dh__title"><h2>Paso ${i + 1}</h2></div><p>texto</p></div>
    </article>`,
  ).join('')
  document.body.innerHTML = `<main class="ck">
    <header class="ck-head"><div><h1>Checklist</h1></div></header>
    <div class="ck-strip"><div class="ck-prog"></div></div>
    <div class="ck-list">
      <div class="ck-seg ck-filter" role="group"><button data-ck-f="all" aria-pressed="true">Todos</button></div>
      <ol class="ck-rows">${rows}</ol>
      <p class="ck-empty" data-ck-empty hidden></p>
    </div>
    ${steps}
  </main>`
}

let ui: GroupUi | undefined
let refilter: Mock<() => void>

function start() {
  refilter = vi.fn<() => void>()
  ui = startGroup({ checklistId: 7, stepIds: STEP_IDS, refilter })
  return ui
}

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const $$ = <T extends Element = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
]
const button = () => $<HTMLButtonElement>('[data-gr-btn]')!
const panel = () => $<HTMLElement>('#gr-panel')!
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
const loaded = () => vi.waitFor(() => expect(button()).not.toBeNull())
const open = async () => {
  await loaded()
  button().click()
  await vi.waitFor(() => expect(panel().hidden).toBe(false))
}
/** Pulsa un botón del panel por su texto. */
const press = (label: string) => {
  const target = $$<HTMLElement>('#gr-panel button, #gr-panel a').find((b) =>
    text(b).includes(label),
  )
  if (!target) throw new Error(`No hay «${label}» en el panel: ${text(panel())}`)
  target.click()
}
const rowStack = (n: number) => $<HTMLButtonElement>(`.ck-row[data-n="${n}"] .gr-stack`)
const ringsOf = (n: number) =>
  $$(`.ck-row[data-n="${n}"] .gr-stack .gr-face`).map((f) => f.classList.contains('is-done'))

beforeEach(() => {
  localStorage.clear()
  stubServer()
  page()
  setCharacters('lin', [LIN, KIWI])
})

afterEach(() => {
  ui?.destroy()
  ui = undefined
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('qué pide', () => {
  it('lee el grupo del personaje activo en esta checklist al arrancar', async () => {
    start()
    await loaded()
    expect(gets()).toHaveLength(1)
    expect(gets()[0]!.url).toBe('/api/grupos?checklist=7&profile=lin')
  })

  it('sin personaje activo no pinta nada ni pide nada', async () => {
    localStorage.clear()
    start()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(calls).toEqual([])
    expect($('[data-gr-btn]')).toBeNull()
  })

  it('si no se pudo leer, no pone un botón que mienta', async () => {
    respond = () => json({ error: 'x' }, 500)
    start()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect($('[data-gr-btn]')).toBeNull()
  })

  it('vuelve a leer al abrir el panel y al volver a la pestaña', async () => {
    start()
    await open()
    await vi.waitFor(() => expect(gets()).toHaveLength(2))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(gets()).toHaveLength(3))
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(gets()).toHaveLength(3)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })

  it('cambiar de personaje vuelve a leer con el nuevo y repinta', async () => {
    respond = (call) =>
      json({
        premium: true,
        group: call.url.includes('profile=lin') ? OWNER_GROUP() : null,
      })
    start()
    await loaded()
    expect(text(button())).toContain('Grupo')
    setCharacters('kiwi', [LIN, KIWI])
    await vi.waitFor(() =>
      expect(gets().map((c) => c.url)).toContain('/api/grupos?checklist=7&profile=kiwi'),
    )
    await vi.waitFor(() => expect(text(button())).toContain('Hacer en grupo'))
    expect($$('.gr-stack')).toHaveLength(0)
  })

  it('una respuesta vieja no pisa una nueva', async () => {
    const pending: ((r: Response) => void)[] = []
    respond = () => new Promise<Response>((resolve) => pending.push(resolve))
    start()
    await vi.waitFor(() => expect(pending).toHaveLength(1))
    setCharacters('kiwi', [LIN, KIWI])
    await vi.waitFor(() => expect(pending).toHaveLength(2))
    // Llega primero la de Kiwi (sin grupo) y después la vieja de Lin (con grupo).
    pending[1]!(json({ premium: true, group: null }))
    await vi.waitFor(() => expect(text(button())).toContain('Hacer en grupo'))
    pending[0]!(json({ premium: true, group: OWNER_GROUP() }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(text(button())).toContain('Hacer en grupo')
    expect($$('.gr-stack')).toHaveLength(0)
  })
})

describe('los papeles', () => {
  it('quien creó el grupo ve la barra, a todos y el enlace para invitar', async () => {
    respond = () => json({ premium: true, group: OWNER_GROUP() })
    start()
    await open()
    expect(button().getAttribute('aria-label')).toBe('Grupo de esta checklist: 3 personas')
    expect(text(button())).toContain('Grupo')
    expect(text($('.gr-btn__n'))).toBe('3')
    const p = text(panel())
    expect(p).toContain('3 de 8')
    expect(p).toContain('Lin')
    expect(p).toContain('Tú')
    expect(p).toContain('Creó el grupo')
    expect(p).toContain('Tom')
    // Tom hizo 3 de 4 pasos: 75 %, y va por el 4.
    expect(p).toContain('75 %')
    expect(p).toContain('va por el paso 4')
    expect(p).toContain('Caduca en 7 días.')
    expect(p).toContain('Cambiar el enlace')
    expect(p).toContain('Borrar el grupo')
    expect(p).toContain('Sacar')
    expect($<HTMLInputElement>('#gr-panel input[readonly]')!.value).toBe(
      `${location.origin}/grupo/AbCdEfGh12345678`,
    )
  })

  it('un miembro no invita: ve de quién es el grupo y puede salir', async () => {
    setCharacters('kiwi', [LIN, KIWI])
    respond = () => json({ premium: false, group: MEMBER_GROUP() })
    start()
    await open()
    const p = text(panel())
    expect(p).toContain('Solo Lin puede invitar a alguien más.')
    expect(p).toContain('Salir del grupo')
    expect(p).not.toContain('Copiar')
    expect(p).not.toContain('Sacar')
    expect(p).not.toContain('Borrar el grupo')
    expect(p).not.toContain('Cambiar el enlace')
  })

  it('con Premium y sin grupo ofrece crearlo con el personaje activo', async () => {
    start()
    await open()
    expect(text(button())).toBe('Hacer en grupo')
    expect($('.gr-btn__lock')).toBeNull()
    const p = text(panel())
    expect(p).toContain('Hacer esta checklist en grupo')
    expect(p).toContain('Entras con Lin')
    expect(p).toContain('Crear el grupo')
  })

  it('sin Premium y sin grupo, el botón lleva candado y el panel manda a /premium', async () => {
    respond = () => json({ premium: false, group: null })
    start()
    await open()
    expect($('.gr-btn__lock')).not.toBeNull()
    expect(text(panel())).toContain('Los grupos son de Premium')
    expect($<HTMLAnchorElement>('#gr-panel a')!.getAttribute('href')).toBe('/premium')
  })

  it('con el grupo en pausa avisa, y a quien lo creó le ofrece volver a Premium', async () => {
    respond = () =>
      json({ premium: false, group: { ...OWNER_GROUP(), paused: true, invite: null } })
    start()
    await open()
    const p = text(panel())
    expect(p).toContain('Tu Premium terminó.')
    expect(p).toContain('Volver a Premium')
    expect($<HTMLAnchorElement>('#gr-panel a')!.getAttribute('href')).toBe('/premium')
    expect(p).not.toContain('Copiar')
    // Quien ya está sigue viéndose.
    expect(p).toContain('Tom')
  })

  it('con el grupo lleno no ofrece enlace', async () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      member(`p${i}`, `P${i}`, { owner: i === 0, you: i === 0 }),
    )
    respond = () => json({ premium: true, group: group(many) })
    start()
    await open()
    expect(text(panel())).toContain('El grupo está lleno (8 de 8)')
    expect($('#gr-panel input[readonly]')).toBeNull()
  })

  it('los nombres se escriben como texto, no como HTML', async () => {
    respond = () =>
      json({
        premium: true,
        group: group([member('lin', '<img src=x onerror=alert(1)>', { owner: true, you: true })]),
      })
    start()
    await open()
    expect($('#gr-panel img[src="x"]')).toBeNull()
    expect(text(panel())).toContain('<img src=x onerror=alert(1)>')
  })
})

describe('la lista de pasos', () => {
  beforeEach(() => {
    respond = () => json({ premium: true, group: OWNER_GROUP() })
  })

  it('cada paso lleva las caras del grupo con el anillo de quien lo hizo', async () => {
    start()
    await vi.waitFor(() => expect($$('.gr-stack')).toHaveLength(4))
    // Lin (local, sin nada) · Tom (s1 s2 s3) · Ana (nada).
    expect(ringsOf(1)).toEqual([false, true, false])
    expect(ringsOf(3)).toEqual([false, true, false])
    expect(ringsOf(4)).toEqual([false, false, false])
    expect(rowStack(2)!.getAttribute('aria-label')).toBe(
      'Paso 2: lo hicieron 1 de 3; falta Lin, Ana',
    )
  })

  it('lo del personaje activo sale del progreso de este navegador y cambia al marcar', async () => {
    writeProgress(localStorage, {
      ...emptyProgress(),
      steps: { s2: { done: true, at: 1 } },
    })
    start()
    await vi.waitFor(() => expect($$('.gr-stack')).toHaveLength(4))
    // El servidor dice que Lin hizo s1, pero manda lo local: solo s2.
    expect(ringsOf(1)[0]).toBe(false)
    expect(ringsOf(2)[0]).toBe(true)
    writeProgress(localStorage, {
      ...emptyProgress(),
      steps: { s2: { done: true, at: 1 }, s4: { done: true, at: 2 } },
    })
    expect(ringsOf(4)[0]).toBe(true)
  })

  it('no marca nada por nadie: no escribe progreso ni llama a nada más que a GET', async () => {
    start()
    await vi.waitFor(() => expect($$('.gr-stack')).toHaveLength(4))
    rowStack(2)!.click()
    expect(writes()).toEqual([])
    expect(localStorage.getItem('ta-web:progress')).toBeNull()
  })

  it('pulsar las caras abre quién lo hizo, solo para mirar', async () => {
    start()
    await vi.waitFor(() => expect($$('.gr-stack')).toHaveLength(4))
    rowStack(2)!.click()
    const pop = $<HTMLElement>('.gr-pop')!
    expect(pop.hidden).toBe(false)
    expect(rowStack(2)!.getAttribute('aria-expanded')).toBe('true')
    const p = text(pop)
    expect(p).toContain('Paso 2 · Paso 2')
    expect(p).toContain('Lo hizo')
    expect(p).toContain('Va por el 1')
    expect(p).toContain('(tú)')
    expect(p).toContain('Cada uno marca lo suyo en su cuenta.')
    expect($$('.gr-pop input, .gr-pop button')).toHaveLength(0)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(pop.hidden).toBe(true)
    expect(document.activeElement).toBe(rowStack(2))
  })

  it('el detalle del paso dice quién del grupo lo hizo', async () => {
    start()
    await vi.waitFor(() => expect($$('.gr-dh')).toHaveLength(4))
    const detail = text($('#paso-2 .gr-dh'))
    expect(detail).toContain('En el grupo')
    expect(detail).toContain('Tom lo hizo')
    expect(detail).toContain('Ana: le falta')
    expect(text($('#paso-4 .gr-dh'))).not.toContain('Todos lo hicieron')
  })

  it('la franja del progreso cuenta cómo va cada uno', async () => {
    start()
    await vi.waitFor(() => expect($('.ck-strip .gr-strip')).not.toBeNull())
    const strip = text($('.gr-strip'))
    expect(strip).toContain('En el grupo')
    expect(strip).toContain('Tom')
    expect(strip).toContain('75 %')
  })

  it('«Falta alguien del grupo» esconde los pasos que hicieron todos', async () => {
    respond = () =>
      json({
        premium: true,
        group: group([
          member('lin', 'Lin', { owner: true, you: true }),
          member('tom', 'Tom', { done: ['s1', 's2', 's3', 's4'] }),
        ]),
      })
    writeProgress(localStorage, {
      ...emptyProgress(),
      steps: { s1: { done: true, at: 1 }, s2: { done: true, at: 1 } },
    })
    const g = start()
    const toggle = () => $<HTMLButtonElement>('.ck-list [data-gr-only]')!
    await vi.waitFor(() => expect($('[data-gr-only]')).not.toBeNull())
    expect(toggle().hidden).toBe(false)
    expect(toggle().previousElementSibling?.classList.contains('ck-filter')).toBe(true)
    expect(text(toggle())).toContain('Falta alguien del grupo')
    // Con la casilla apagada todos los pasos pasan.
    expect([1, 2, 3, 4].map((n) => g.matches(n))).toEqual([true, true, true, true])
    refilter.mockClear()
    toggle().click()
    expect(toggle().getAttribute('aria-pressed')).toBe('true')
    expect(refilter).toHaveBeenCalled()
    // Lin y Tom hicieron 1 y 2: solo faltan el 3 y el 4.
    expect([1, 2, 3, 4].map((n) => g.matches(n))).toEqual([false, false, true, true])
    expect(text($('[data-gr-onlyc]'))).toBe('2')
    // Marcar lo suyo mueve el filtro al momento.
    refilter.mockClear()
    writeProgress(localStorage, {
      ...emptyProgress(),
      steps: { s1: { done: true, at: 1 }, s2: { done: true, at: 1 }, s3: { done: true, at: 2 } },
    })
    expect(g.matches(3)).toBe(false)
    expect(refilter).toHaveBeenCalled()
  })

  it('si el filtro deja la lista vacía lo dice', async () => {
    respond = () =>
      json({
        premium: true,
        group: group([member('lin', 'Lin', { owner: true, you: true, done: STEP_IDS })]),
      })
    writeProgress(localStorage, {
      ...emptyProgress(),
      steps: Object.fromEntries(STEP_IDS.map((id) => [id, { done: true, at: 1 }])),
    })
    const g = start()
    await vi.waitFor(() => expect($('[data-gr-only]')).not.toBeNull())
    expect(g.emptyText()).toBeNull()
    $<HTMLButtonElement>('[data-gr-only]')!.click()
    expect(g.emptyText()).toBe('Todo el grupo hizo todos los pasos.')
  })
})

describe('el panel', () => {
  it('al abrir lleva el foco al panel y Escape lo cierra y devuelve el foco al botón', async () => {
    start()
    await open()
    expect(document.activeElement).toBe(panel())
    expect(button().getAttribute('aria-expanded')).toBe('true')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(panel().hidden).toBe(true)
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button())
  })

  it('un clic fuera lo cierra', async () => {
    start()
    await open()
    document.querySelector('h1')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(panel().hidden).toBe(true)
  })

  it('va dentro de «Progreso de» si ya está, y si no, en la cabecera', async () => {
    document
      .querySelector('.ck-head > div')!
      .insertAdjacentHTML(
        'beforeend',
        '<div class="ck-who"><span class="ck-who__l">Progreso de</span></div>',
      )
    start()
    await loaded()
    expect(button().closest('.ck-who')).not.toBeNull()
    ui!.destroy()
    document.querySelector('.ck-who')!.remove()
    start()
    await loaded()
    expect(button().closest('.ck-head')).not.toBeNull()
    expect(button().closest('.ck-who')).toBeNull()
  })

  it('sigue a «Progreso de» cuando aparece y cuando se va', async () => {
    start()
    await loaded()
    const host = document.querySelector('.ck-head > div')!
    expect(button().closest('.ck-who')).toBeNull()
    host.insertAdjacentHTML('beforeend', '<div class="ck-who"></div>')
    await vi.waitFor(() => expect(button().closest('.ck-who')).not.toBeNull())
    document.querySelector('.ck-who')!.remove()
    await vi.waitFor(() => expect(button()?.closest('.ck-head')).not.toBeNull())
  })

  it('en el móvil abre con telón de fondo y el telón la cierra', async () => {
    const small = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 40rem'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    vi.stubGlobal('matchMedia', small)
    start()
    await open()
    const scrim = $<HTMLElement>('[data-gr-scrim]')!
    expect(scrim.hidden).toBe(false)
    scrim.click()
    expect(panel().hidden).toBe(true)
    expect(scrim.hidden).toBe(true)
    expect(document.activeElement).toBe(button())
  })

  it('al pararla quita todo lo que puso', async () => {
    respond = () => json({ premium: true, group: OWNER_GROUP() })
    const g = start()
    await vi.waitFor(() => expect($$('.gr-stack')).toHaveLength(4))
    g.destroy()
    for (const selector of [
      '[data-gr-btn]',
      '.gr-stack',
      '.gr-strip',
      '.gr-dh',
      '[data-gr-only]',
      '.gr-pop',
    ]) {
      expect($(selector), selector).toBeNull()
    }
  })
})

describe('las acciones', () => {
  it('crear el grupo manda el personaje activo y enseña el enlace', async () => {
    respond = (call) =>
      call.method === 'POST'
        ? json(
            {
              premium: true,
              group: group([member('lin', 'Lin', { owner: true, you: true })]),
            },
            201,
          )
        : json({ premium: true, group: null })
    start()
    await open()
    press('Crear el grupo')
    await vi.waitFor(() => expect(text(panel())).toContain('Grupo creado'))
    expect(writes()).toEqual([
      { url: '/api/grupos', method: 'POST', body: { checklist: 7, profile: 'lin' } },
    ])
    expect($<HTMLInputElement>('#gr-panel input[readonly]')!.value).toContain('/grupo/AbCdEf')
    expect(text(button())).toContain('Grupo')
    press('Listo')
    expect(text(panel())).toContain('1 de 8')
  })

  it('cambiar el enlace pide uno nuevo y lo enseña', async () => {
    respond = (call) =>
      call.method === 'POST'
        ? json({ invite: { code: 'ZZZZZZZZZZZZZZZZ', expiresAt: EXPIRES } })
        : json({ premium: true, group: OWNER_GROUP() })
    start()
    await open()
    press('Cambiar el enlace')
    await vi.waitFor(() =>
      expect($<HTMLInputElement>('#gr-panel input[readonly]')!.value).toContain('ZZZZZZZZZZZZZZZZ'),
    )
    expect(writes()).toEqual([{ url: '/api/grupos/g1/enlace', method: 'POST', body: undefined }])
  })

  it('sacar a alguien pide confirmación y borra a ese personaje', async () => {
    respond = (call) =>
      call.method === 'DELETE' ? noContent() : json({ premium: true, group: OWNER_GROUP() })
    start()
    await open()
    press('Sacar')
    expect(writes()).toEqual([])
    expect(text(panel())).toContain('¿Sacar a')
    press('Cancelar')
    expect(writes()).toEqual([])
    press('Sacar')
    // El botón de confirmar es el de la fila de confirmación.
    $<HTMLButtonElement>('#gr-panel [data-gr-yes]')!.click()
    await vi.waitFor(() => expect(text(panel())).toContain('2 de 8'))
    expect(writes()).toEqual([
      { url: '/api/grupos/g1/miembros/tom', method: 'DELETE', body: undefined },
    ])
    expect($$('.gr-stack')[0]!.querySelectorAll('.gr-face')).toHaveLength(2)
  })

  it('salir del grupo borra al personaje activo y deja «Hacer en grupo»', async () => {
    setCharacters('kiwi', [LIN, KIWI])
    respond = (call) =>
      call.method === 'DELETE' ? noContent() : json({ premium: false, group: MEMBER_GROUP() })
    start()
    await open()
    press('Salir del grupo')
    expect(writes()).toEqual([])
    $<HTMLButtonElement>('#gr-panel [data-gr-yes]')!.click()
    await vi.waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0]).toEqual({
      url: '/api/grupos/g1/miembros/kiwi',
      method: 'DELETE',
      body: undefined,
    })
    await vi.waitFor(() => expect(text(button())).toContain('Hacer en grupo'))
    expect(panel().hidden).toBe(true)
    expect($$('.gr-stack')).toHaveLength(0)
    expect(document.activeElement).toBe(button())
  })

  it('borrar el grupo pide confirmación y lo borra entero', async () => {
    respond = (call) =>
      call.method === 'DELETE' ? noContent() : json({ premium: true, group: OWNER_GROUP() })
    start()
    await open()
    press('Borrar el grupo')
    expect(text(panel())).toContain('¿Borrar el grupo?')
    $<HTMLButtonElement>('#gr-panel [data-gr-yes]')!.click()
    await vi.waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0]).toEqual({ url: '/api/grupos/g1', method: 'DELETE', body: undefined })
    await vi.waitFor(() => expect(text(button())).toContain('Hacer en grupo'))
    expect($$('.gr-stack')).toHaveLength(0)
    expect($('.gr-strip')).toBeNull()
  })

  it('si el servidor no deja, lo dice en el panel y no cambia nada', async () => {
    respond = (call) =>
      call.method === 'POST'
        ? json({ error: 'already_in_group' }, 409)
        : json({ premium: true, group: null })
    start()
    await open()
    press('Crear el grupo')
    await vi.waitFor(() =>
      expect($('#gr-panel [role="alert"]')?.textContent).toContain('ya está en un grupo'),
    )
    expect(text(panel())).toContain('Crear el grupo')
    expect($$('.gr-stack')).toHaveLength(0)
  })

  it('un fallo de red también se dice', async () => {
    respond = (call) => {
      if (call.method === 'POST') throw new TypeError('offline')
      return json({ premium: true, group: null })
    }
    start()
    await open()
    press('Crear el grupo')
    await vi.waitFor(() => expect($('#gr-panel [role="alert"]')).not.toBeNull())
  })

  it('copiar el enlace lo manda al portapapeles', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    respond = () => json({ premium: true, group: OWNER_GROUP() })
    start()
    await open()
    press('Copiar')
    expect(writeText).toHaveBeenCalledWith(`${location.origin}/grupo/AbCdEfGh12345678`)
    await vi.waitFor(() => expect(text($('#gr-panel [data-gr-copy]'))).toBe('Copiado'))
  })

  it('si el navegador no deja copiar, no dice que copió: deja el enlace seleccionado', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    })
    respond = () => json({ premium: true, group: OWNER_GROUP() })
    start()
    await open()
    press('Copiar')
    await vi.waitFor(() =>
      expect(text($('.toast[data-visible]'))).toBe(
        'No se pudo copiar. El enlace ya está seleccionado: cópialo a mano.',
      ),
    )
    expect(text($('#gr-panel [data-gr-copy]'))).toBe('Copiar')
  })
})
