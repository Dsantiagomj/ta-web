// El huevo de un Dofus, lleno de color hasta donde llevas (egg-fill.css). Solo con Premium: lo usan la
// guía (path-progress.ts) y el índice (index-progress.ts).

import './egg-fill.css'

/** Pone debajo del huevo que hay en `box` su copia sin color, una sola vez. */
export function greyEgg(box: Element | null | undefined) {
  const art = box?.firstElementChild
  if (!box || !art || art.classList.contains('egg-grey')) return
  const grey = art.cloneNode(true) as HTMLElement
  grey.classList.add('egg-grey')
  box.prepend(grey)
}

/**
 * Llena el huevo hasta `percent`. El servidor lo pintó lleno: la primera vez baja desde ahí. Sin leerlo
 * antes, el navegador juntaría los dos valores y no habría de dónde partir.
 */
export function fillEgg(page: HTMLElement, percent: number) {
  if (!page.style.getPropertyValue('--pc')) void getComputedStyle(page).getPropertyValue('--pc')
  page.style.setProperty('--pc', String(percent))
}
