import { useSyncExternalStore } from 'react'
import { vi } from 'vitest'

// La dirección y el historial de una página que se mueve con history.pushState y replaceState
// (board-page.test.tsx y trades-page.test.tsx). happy-dom no los cambia; Next pone al día con ellos
// `useSearchParams`, y aquí lo hace un evento:
//   vi.mock('next/navigation', async () => ({
//     useSearchParams: (await import('./fake-history')).useSearchParams,
//   }))

/** Lo que hay en el historial de la pestaña. */
export let entries: { state: unknown; href: string }[] = []

const subscribe = (listener: () => void) => {
  window.addEventListener('popstate', listener)
  return () => window.removeEventListener('popstate', listener)
}
export const useSearchParams = () =>
  new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search))

function land() {
  const { state, href } = entries.at(-1)!
  Object.defineProperty(window.history, 'state', { configurable: true, get: () => state })
  window.location.href = new URL(href, 'http://localhost').href
  window.dispatchEvent(new Event('popstate'))
}
const go = (href: string, state: unknown) => {
  entries.push({ state, href })
  land()
}

export const address = () => window.location.pathname + window.location.search

/** Abre la página en `href`; `wide`, si caben la lista y lo elegido. */
export function arrive(href: string, wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width') && wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  entries = [{ state: null, href }]
  land()
  vi.spyOn(window.history, 'pushState').mockImplementation((state, _, url) =>
    go(String(url), state),
  )
  vi.spyOn(window.history, 'replaceState').mockImplementation((state, _, url) => {
    entries.pop()
    go(String(url), state)
  })
  vi.spyOn(window.history, 'back').mockImplementation(() => {
    entries.pop()
    land()
  })
}
