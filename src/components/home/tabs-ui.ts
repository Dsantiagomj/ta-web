// Las pestañas de la portada (las checklists, las herramientas y las zonas) sobre el HTML del
// servidor: el patrón de pestañas de la ARIA APG. El panel que se ve lleva data-on (pieces.css).

export interface Tabs {
  readonly tabs: HTMLElement[]
  readonly current: HTMLElement
  /** Enseña esa pestaña; con `focus`, además la enfoca. */
  pick(tab: HTMLElement, focus?: boolean): void
}

export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Deja una pestaña en el centro de su fila, si la fila se desplaza. */
export function center(tab: HTMLElement): void {
  const list = tab.parentElement
  if (!list || list.scrollWidth <= list.clientWidth + 1) return
  list.scrollTo({
    left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2,
    behavior: isStill() ? 'auto' : 'smooth',
  })
}

/**
 * `onPick` se llama cada vez que se enseña una; `byHand`, si la eligió la persona (un clic o el
 * teclado) y no el recorrido automático.
 */
export function startTabs(
  list: HTMLElement,
  signal: AbortSignal,
  onPick: (tab: HTMLElement, byHand: boolean) => void,
): Tabs {
  const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')]
  const selected = (tab: HTMLElement) => tab.getAttribute('aria-selected') === 'true'
  const show = (tab: HTMLElement, focus: boolean, byHand: boolean) => {
    for (const each of tabs) {
      const on = each === tab
      each.setAttribute('aria-selected', String(on))
      each.tabIndex = on ? 0 : -1
      document
        .getElementById(each.getAttribute('aria-controls') ?? '')
        ?.toggleAttribute('data-on', on)
    }
    if (focus) tab.focus({ preventScroll: true })
    center(tab)
    onPick(tab, byHand)
  }
  list.addEventListener(
    'click',
    (event) => {
      const tab = (event.target as Element).closest<HTMLElement>('[role="tab"]')
      if (tab) show(tab, false, true)
    },
    { signal },
  )
  list.addEventListener(
    'keydown',
    (event) => {
      const at = tabs.indexOf(document.activeElement as HTMLElement)
      const next = {
        ArrowRight: at + 1,
        ArrowDown: at + 1,
        ArrowLeft: at - 1,
        ArrowUp: at - 1,
        Home: 0,
        End: tabs.length - 1,
      }[event.key]
      if (at < 0 || next === undefined) return
      event.preventDefault()
      show(tabs[(next + tabs.length) % tabs.length], true, true)
    },
    { signal },
  )
  return {
    tabs,
    get current() {
      return tabs.find(selected) ?? tabs[0]
    },
    pick: (tab, focus = false) => show(tab, focus, false),
  }
}
