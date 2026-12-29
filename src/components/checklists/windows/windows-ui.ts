// Abrir los ventanales de /checklists sobre el HTML del servidor (Windows.tsx). Con el ratón se abre
// el que tiene debajo; con el teclado, el que recibe el foco. Con el dedo, el primer toque abre y el
// segundo entra. Sin JavaScript queda abierta la primera y las demás son enlaces.

/** Lo que el ratón ha de quedarse encima, para no abrir los que solo cruza. */
const REST_MS = 90
/** Lo que tapa la cabecera fija. */
const HEADER = 90

export interface Windows {
  /** Abre la de esa checklist, si la persona no ha elegido ya otra. */
  suggest(slug: string): void
  stop(): void
}

export function startWindows(list: HTMLElement): Windows {
  const events = new AbortController()
  const { signal } = events
  const windows = [...list.querySelectorAll<HTMLElement>('[data-window]')]
  const stacked = matchMedia('(max-width: 74.99rem)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let resting: ReturnType<typeof setTimeout> | undefined
  let settling: ReturnType<typeof setTimeout> | undefined
  let chosen = false
  let pressing = false

  const show = (window: HTMLElement) => {
    for (const each of windows) each.classList.toggle('is-on', each === window)
  }
  const open = (picked: HTMLElement) => {
    chosen = true
    if (picked.classList.contains('is-on')) return
    show(picked)
    if (!stacked.matches) return
    // En columna, al cerrarse la de arriba la elegida sube: que no quede fuera de la pantalla.
    clearTimeout(settling)
    settling = setTimeout(
      () => {
        const { top, bottom } = picked.getBoundingClientRect()
        if (top >= HEADER && bottom <= innerHeight) return
        scrollBy({ top: top - HEADER, behavior: still.matches ? 'instant' : 'smooth' })
      },
      still.matches ? 0 : 380,
    )
  }

  for (const window of windows) {
    window.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType !== 'mouse' || stacked.matches) return
        clearTimeout(resting)
        resting = setTimeout(() => open(window), REST_MS)
      },
      { signal },
    )
    window.addEventListener('pointerleave', () => clearTimeout(resting), { signal })
    // El foco llega antes que el clic: con el dedo abriría la ventana y el mismo toque entraría.
    window.addEventListener('pointerdown', () => (pressing = true), { signal })
    window.addEventListener('focusin', () => !pressing && open(window), { signal })
    window.addEventListener(
      'click',
      (event) => {
        pressing = false
        // Abrirla en otra pestaña es entrar.
        if (window.classList.contains('is-on') || event.metaKey || event.ctrlKey) return
        event.preventDefault()
        open(window)
      },
      { signal },
    )
  }
  for (const end of ['pointerup', 'pointercancel']) {
    addEventListener(end, () => setTimeout(() => (pressing = false), 60), { signal })
  }

  return {
    suggest(slug) {
      const window = windows.find(({ dataset }) => dataset.window === slug)
      if (window && !chosen) show(window)
    },
    stop() {
      events.abort()
      clearTimeout(resting)
      clearTimeout(settling)
    },
  }
}
