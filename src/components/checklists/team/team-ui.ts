// El mapa del equipo sobre el HTML del servidor (Team.tsx): cambia de vista, mueve a los personajes
// cuando la sección entra en pantalla y, con Premium, trae al equipo de verdad (team-real.ts, con
// import(): a los demás no les llega).
import type { StorageLike } from '@/lib/browser-storage/storage'

/** `windows`: los ventanales, donde salen las caras del equipo. Devuelve con qué pararlo. */
export function startTeam(
  root: HTMLElement,
  windows: HTMLElement,
  storage: StorageLike | null,
): () => void {
  const events = new AbortController()
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('button[data-view-of]')]
  for (const tab of tabs) {
    const pick = () => {
      for (const each of tabs) each.setAttribute('aria-expanded', String(each === tab))
      root.dataset.view = tab.dataset.viewOf
    }
    tab.addEventListener('click', pick, { signal: events.signal })
  }

  const seen = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      root.dataset.live = ''
      seen.disconnect()
    },
    { threshold: 0.25 },
  )
  seen.observe(root.querySelector('[data-stage]') ?? root)

  const html = document.documentElement
  let stopReal: (() => void) | undefined
  let asked = false
  const real = () => {
    if (asked || !storage || !html.hasAttribute('data-premium')) return
    asked = true
    import('./team-real')
      .then(({ fetchTeam, startRealTeam }) => {
        if (events.signal.aborted) return
        stopReal = startRealTeam(root, windows, { storage, load: fetchTeam })
      })
      .catch((error: unknown) => console.error(error))
  }
  // Lo dice /api/me, a veces con la página ya pintada.
  const premiumWatch = new MutationObserver(real)
  premiumWatch.observe(html, { attributeFilter: ['data-premium'] })
  real()

  return () => {
    events.abort()
    seen.disconnect()
    premiumWatch.disconnect()
    stopReal?.()
  }
}
