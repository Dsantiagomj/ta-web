// Elegir un Dofus en «¿Vas por un Dofus en concreto?» sobre el HTML del servidor (Finder.tsx): entran
// los personajes de las checklists que lo dan, se van los demás y cada enlace lleva a su paso.
import { finderText } from './finder-text'

type FoundIn = [slug: string, n?: number]

export function startFinder(root: HTMLElement): () => void {
  const events = new AbortController()
  const eggs = [...root.querySelectorAll<HTMLButtonElement>('button[data-in]')]
  const cast = root.querySelector<HTMLElement>('[data-cast]')
  const people = [...root.querySelectorAll<HTMLElement>('[data-slug]')]
  const picked = root.querySelector<HTMLElement>('[data-picked]')
  const guide = root.querySelector<HTMLAnchorElement>('[data-guide-link]')
  if (!cast || !picked || !guide) return () => {}

  const pick = (egg: HTMLButtonElement) => {
    for (const each of eggs) each.setAttribute('aria-pressed', String(each === egg))
    const found = JSON.parse(egg.dataset.in ?? '[]') as FoundIn[]
    cast.style.setProperty('--n', String(found.length))
    for (const person of people) {
      const at = found.findIndex(([slug]) => slug === person.dataset.slug)
      person.classList.toggle('is-in', at >= 0)
      person.inert = at < 0
      if (at < 0) continue
      const n = found[at]![1]
      const link = person.querySelector('a')!
      person.style.setProperty('--k', String(at))
      link.setAttribute('href', `${link.dataset.href}${n ? `#paso-${n}` : ''}`)
      person.querySelector('b')!.textContent = finderText.at(n)
    }
    picked.textContent = egg.dataset.name ?? ''
    guide.hidden = !egg.dataset.guide
    if (egg.dataset.guide) guide.setAttribute('href', egg.dataset.guide)
  }

  for (const egg of eggs) egg.addEventListener('click', () => pick(egg), { signal: events.signal })
  return () => events.abort()
}
