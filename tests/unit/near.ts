import { vi } from 'vitest'

/** Un IntersectionObserver que obedece a la prueba: `see` acerca a la pantalla lo que se observa. */
export function stubNear() {
  const watched = new Map<Element, () => void>()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      box: Element | undefined
      constructor(private act: (entries: { isIntersecting: boolean }[]) => void) {}
      observe(box: Element) {
        this.box = box
        watched.set(box, () => this.act([{ isIntersecting: true }]))
      }
      disconnect() {
        if (this.box) watched.delete(this.box)
      }
    },
  )
  return (selector: string) => {
    for (const [box, act] of [...watched]) if (box.matches(selector)) act()
  }
}
