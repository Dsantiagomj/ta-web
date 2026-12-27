// Lo que los ajustes de la checklist cambian en la página, fuera del paso abierto: la lista compacta
// y el tamaño van en <html>, donde los ven también la hoja del móvil y el script de early-settings.ts.
import { checklistSettings, DEFAULT_SETTINGS } from './settings'

const html = () => document.documentElement

export function paintSettings(): void {
  const { list, size } = checklistSettings()
  const mark = (name: string, value: string, usual: string) =>
    value === usual ? html().removeAttribute(name) : html().setAttribute(name, value)
  mark('data-ck-list', list, DEFAULT_SETTINGS.list)
  mark('data-ck-size', size, DEFAULT_SETTINGS.size)
}

export function clearSettings(): void {
  for (const name of ['data-ck-list', 'data-ck-size', 'data-ck-opens-next'])
    html().removeAttribute(name)
}

/** Cuánto baja el paso elegido desde el borde de la lista al llevarlo a la vista. */
const placeFor = (list: HTMLElement) => list.clientHeight / 3

/** Lleva `row` a un tercio de la lista: lo que hay que sumar a su `scrollTop`. */
export const rowOffset = (list: HTMLElement, row: HTMLElement) =>
  row.getBoundingClientRect().top - list.getBoundingClientRect().top - placeFor(list)

/**
 * Cambia el alto de las filas sin que la elegida se mueva de donde se lee; si estaba fuera de la
 * vista, la trae. Lo nuevo entra con un fundido.
 */
export function relist(list: HTMLElement, change: () => void): void {
  const row = list.querySelector<HTMLElement>('.ck-row[aria-current="true"]')
  const before = row?.getBoundingClientRect().top ?? 0
  change()
  if (row && !row.hidden) {
    list.scrollTop += row.getBoundingClientRect().top - before
    const box = list.getBoundingClientRect()
    const at = row.getBoundingClientRect()
    if (at.top < box.top || at.bottom > box.bottom) list.scrollTop += rowOffset(list, row)
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const part of list.querySelectorAll(':scope > .ck-rows, :scope > .ck-tramo')) {
    part.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
  }
}
