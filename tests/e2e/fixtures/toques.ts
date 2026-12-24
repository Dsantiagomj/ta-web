import type { Page } from '@playwright/test'

/**
 * Los controles que no llegan a 44px con el dedo (DESIGN.md, Accessibility) y lo que se sale por
 * un lado, en lo que se ve de la página. Cuenta el área que se pulsa: con el `::after` que la
 * agranda (hit-target) o con la etiqueta de una casilla. Los enlaces dentro de un texto quedan
 * fuera, como en WCAG 2.5.8.
 */
export function touchProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const MIN = 43.5
    const px = (value: string) => parseFloat(value) || 0
    const name = (el: Element) =>
      el.tagName.toLowerCase() +
      [...el.classList]
        .slice(0, 3)
        .map((c) => `.${c}`)
        .join('')
    const problems = new Set<string>()

    if (document.documentElement.scrollWidth > innerWidth) {
      const wide = [...document.body.querySelectorAll('*')].filter(
        (el) => el.getBoundingClientRect().right > innerWidth + 1,
      )
      problems.add(`desborda: ${wide.slice(0, 4).map(name).join(', ')}`)
    }

    const inText = (el: Element, style: CSSStyleDeclaration) =>
      el.tagName === 'A' &&
      style.display === 'inline' &&
      (el.closest('p') !== null ||
        [...(el.parentElement?.childNodes ?? [])].some(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
        ))

    const controls = document.querySelectorAll<HTMLElement>(
      'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]',
    )
    const modal = [...document.querySelectorAll('dialog:modal')].at(-1)
    for (const el of controls) {
      if (modal && !modal.contains(el)) continue
      if (
        el.closest('[inert]') ||
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue
      const box = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      if (box.width < 2 || box.height < 2 || style.pointerEvents === 'none') continue
      if (inText(el, style)) continue
      let { width, height } = box
      const grow = (w: number, h: number) => {
        width = Math.max(width, w)
        height = Math.max(height, h)
      }
      for (const part of ['::before', '::after']) {
        const area = getComputedStyle(el, part)
        if (
          area.content !== 'none' &&
          area.position === 'absolute' &&
          area.pointerEvents !== 'none'
        )
          grow(px(area.width), px(area.height))
      }
      const labels = el instanceof HTMLInputElement ? [...(el.labels ?? [])] : []
      for (const label of labels) {
        const { width: w, height: h } = label.getBoundingClientRect()
        grow(w, h)
        const area = getComputedStyle(label, '::after')
        if (area.content !== 'none' && area.position === 'absolute')
          grow(px(area.width), px(area.height))
      }
      if (width < MIN || height < MIN) {
        const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)
        problems.add(
          `${Math.round(width)}×${Math.round(height)} ${name(el)} en ${name(el.parentElement!)} «${text}»`,
        )
      }
    }
    return [...problems]
  })
}
