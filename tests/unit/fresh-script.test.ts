import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FRESH_EVERY_MS, freshScript } from '@/lib/site/fresh-script'

// Una pestaña con una versión anterior de la web se pone al día sola, y nunca se lleva por delante
// lo que el lector tenía a medias. Se ejecuta el script de verdad, con un navegador falso.

const MINE = 'abc123'
const NEXT = 'def456'

type Options = {
  commit?: string
  path?: string
  /** Bytes que bajó la página: 0 si salió de la caché del navegador. */
  transferSize?: number
  /** Lo que encuentra el selector de diálogos y vídeos. */
  open?: boolean
  overlay?: boolean
  /** La misma ventana sin Picture-in-Picture (Firefox, Safari): solo la dice su botón, este. */
  popup?: string
  /** Cómo llegó a la página: 'reload' si viene de recargar. */
  type?: string
  offline?: boolean
}

function page(options: Options = {}) {
  const {
    commit = NEXT,
    path = '/una-guia',
    transferSize = 5000,
    type,
    open,
    overlay,
    popup,
    offline,
  } = options
  const listeners: Record<string, ((event: unknown) => void)[]> = {}
  const listen = (name: string, listener: (event: unknown) => void) =>
    void (listeners[name] ??= []).push(listener)
  const document = {
    hidden: false,
    addEventListener: listen,
    querySelector: (selector: string) =>
      open || (popup && selector.includes(`${popup}[data-open]`)) ? {} : null,
  }
  const location = { pathname: path, reload: vi.fn() }
  const fetch = vi.fn(async () => {
    if (offline) throw new TypeError('Failed to fetch')
    return { ok: true, json: async () => ({ status: 'ok', commit }) }
  })
  const window = popup ? {} : { documentPictureInPicture: { window: overlay ? {} : null } }
  const performance = { getEntriesByType: () => [{ transferSize, type: type ?? 'navigate' }] }
  const script = freshScript({ GIT_COMMIT_SHA: MINE })!
  new Function(
    'window',
    'document',
    'location',
    'fetch',
    'performance',
    'addEventListener',
    script,
  )(window, document, location, fetch, performance, listen)
  const emit = async (name: string, event: unknown = {}) => {
    listeners[name]?.forEach((listener) => listener(event))
    await vi.advanceTimersByTimeAsync(0)
  }
  return {
    document,
    fetch,
    reload: location.reload,
    emit,
    load: () => emit('pageshow', { persisted: false }),
    /** El lector vuelve a la pestaña tras `away` ms. */
    comeBack: async (away = FRESH_EVERY_MS) => {
      document.hidden = true
      await emit('visibilitychange')
      vi.advanceTimersByTime(away)
      document.hidden = false
      await emit('visibilitychange')
    },
  }
}

describe('freshScript', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('al volver tras una hora con otra versión desplegada, recarga', async () => {
    const tab = page()
    await tab.load()
    await tab.comeBack()
    expect(tab.fetch).toHaveBeenCalledExactlyOnceWith('/api/health', { cache: 'no-store' })
    expect(tab.reload).toHaveBeenCalledOnce()
  })

  it('con la misma versión no recarga', async () => {
    const tab = page({ commit: MINE })
    await tab.comeBack()
    expect(tab.fetch).toHaveBeenCalledOnce()
    expect(tab.reload).not.toHaveBeenCalled()
  })

  it('antes de una hora no pregunta, y después, una vez por hora', async () => {
    const tab = page({ commit: MINE })
    await tab.comeBack(FRESH_EVERY_MS - 1)
    expect(tab.fetch).not.toHaveBeenCalled()
    await tab.comeBack(1)
    await tab.comeBack(1000)
    expect(tab.fetch).toHaveBeenCalledOnce()
  })

  it('al cargar pregunta solo si la página salió de la caché del navegador', async () => {
    const fresh = page()
    await fresh.load()
    expect(fresh.fetch).not.toHaveBeenCalled()

    const cached = page({ transferSize: 0 })
    await cached.load()
    expect(cached.reload).toHaveBeenCalledOnce()
  })

  it('una página que vuelve del historial cuenta como volver a la pestaña', async () => {
    const tab = page()
    await tab.emit('pageshow', { persisted: true })
    expect(tab.fetch).not.toHaveBeenCalled()
    vi.advanceTimersByTime(FRESH_EVERY_MS)
    await tab.emit('pageshow', { persisted: true })
    expect(tab.reload).toHaveBeenCalledOnce()
  })

  it('si tras recargar sigue llegando la página de antes, espera una hora: nunca en bucle', async () => {
    const tab = page({ type: 'reload', transferSize: 0 })
    await tab.load()
    expect(tab.fetch).not.toHaveBeenCalled()
    await tab.comeBack()
    expect(tab.reload).toHaveBeenCalledOnce()
  })

  it.each<[string, Options]>([
    ['un diálogo o un vídeo abierto', { open: true }],
    ['la ventana «Encima del juego»', { overlay: true }],
    ['esa ventana en un navegador sin Picture-in-Picture', { popup: '.enc-open' }],
    ['y desde el botón que dibuja el juego', { popup: '.enc-scene' }],
    ['una partida', { path: '/juegos/mapa' }],
  ])('con %s no recarga', async (_, options) => {
    const tab = page(options)
    await tab.comeBack()
    expect(tab.reload).not.toHaveBeenCalled()
  })

  it('con algo escrito no recarga', async () => {
    const tab = page()
    await tab.emit('input', { target: { type: 'text' } })
    await tab.comeBack()
    expect(tab.reload).not.toHaveBeenCalled()
  })

  // Una oferta de almas se arma solo con botones: no escribe nada, y recargar la perdería.
  it('con un formulario tocado no recarga; un clic fuera de uno no cuenta', async () => {
    const form = page()
    await form.emit('click', { target: { closest: () => ({}) } })
    await form.comeBack()
    expect(form.reload).not.toHaveBeenCalled()

    const outside = page()
    await outside.emit('click', { target: { closest: () => null } })
    await outside.comeBack()
    expect(outside.reload).toHaveBeenCalledOnce()
  })

  // El progreso de una checklist se guarda al marcar: es la página que más días pasa abierta.
  it('una casilla marcada no impide recargar', async () => {
    const tab = page()
    await tab.emit('input', { target: { type: 'checkbox' } })
    await tab.comeBack()
    expect(tab.reload).toHaveBeenCalledOnce()
  })

  it('si el lector escribe mientras se pregunta, tampoco', async () => {
    const tab = page()
    vi.advanceTimersByTime(FRESH_EVERY_MS)
    const asking = tab.emit('visibilitychange')
    void tab.emit('input', { target: { type: 'textarea' } })
    await asking
    expect(tab.fetch).toHaveBeenCalledOnce()
    expect(tab.reload).not.toHaveBeenCalled()
  })

  it('sin red no pasa nada y vuelve a preguntar más tarde', async () => {
    const tab = page({ offline: true })
    await tab.comeBack()
    await tab.comeBack()
    expect(tab.fetch).toHaveBeenCalledTimes(2)
    expect(tab.reload).not.toHaveBeenCalled()
  })

  it('sin commit conocido no hay script, y el valor no puede cerrar la etiqueta', () => {
    expect(freshScript({})).toBeUndefined()
    expect(freshScript({ GIT_COMMIT_SHA: '</script>' })).not.toContain('</script>')
  })
})
