import { METALOGROS_CITY_KEY } from '@/lib/browser-storage/metalogros-keys'
import { readText, sessionStore, writeText } from '@/lib/browser-storage/storage'

const cityOf = (input: HTMLElement) => input.closest<HTMLElement>('[data-city]')?.dataset.city

/**
 * En un logro de alineamiento, la ciudad que se eligió en Metalogros o en otro logro. El HTML es el
 * mismo para todos y sale con Bonta (Segments.tsx). La baja PageEnhancements solo en esas páginas: en
 * su JavaScript la pagarían todas las guías.
 */
export function rememberCity(inputs: HTMLElement) {
  const saved = readText(sessionStore(), METALOGROS_CITY_KEY)
  const known = [...inputs.querySelectorAll('input')].find((input) => cityOf(input) === saved)
  if (known && !known.checked) known.click()
  inputs.addEventListener('change', (event) => {
    const city = cityOf(event.target as HTMLElement)
    if (event.isTrusted && city) writeText(sessionStore(), METALOGROS_CITY_KEY, city)
  })
}
