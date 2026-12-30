// La ciudad de Alineamiento en /metalogros (MetalogrosCities.tsx): la lista cambia sola, con CSS; aquí el
// mapa vuela a ella y se recuerda mientras dure la visita, también en la página de cada logro
// (city-memory.ts). DOM sin React.

import { METALOGROS_CITY_KEY } from '@/lib/browser-storage/metalogros-keys'
import { readText, sessionStore, writeText } from '@/lib/browser-storage/storage'

import type { ZoneMap } from './metalogros-map'

const inputsOf = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLInputElement>('.wm-cities input'),
]

/** Elegir una desde el código: cambia la lista y el mapa, y no se recuerda como elegida. */
export function pickCity(root: ParentNode, city: string | undefined): void {
  const input = inputsOf(root).find(({ value }) => value === city)
  if (!input || input.checked) return
  input.checked = true
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

export function cities(root: HTMLElement, map: ZoneMap): () => void {
  const box = root.querySelector<HTMLElement>('.wm-cities')
  if (!box) return () => {}
  const show = () => {
    const input = inputsOf(root).find(({ checked }) => checked)
    if (input) map.city(input.value as 'bonta' | 'brakmar', input.dataset.figure!)
  }
  const onChange = (event: Event) => {
    show()
    // Solo la que toca la persona: la de su personaje la pone su progreso (metalogros-progress.ts).
    if (event.isTrusted) {
      writeText(sessionStore(), METALOGROS_CITY_KEY, (event.target as HTMLInputElement).value)
    }
  }
  box.addEventListener('change', onChange)
  pickCity(root, readText(sessionStore(), METALOGROS_CITY_KEY) ?? undefined)
  show()
  return () => box.removeEventListener('change', onChange)
}
