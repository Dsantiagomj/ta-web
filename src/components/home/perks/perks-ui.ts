// «Juega con Premium»: el tirador de la comparación y los temas para probar en esta página.
import { isPremiumTheme } from '@/lib/theme/premium-themes'
import { resolveTheme, type Theme } from '@/lib/theme/theme'
import { changeTheme } from '@/lib/theme/theme-client'

import { isStill } from '../tabs-ui'

const root = document.documentElement

/** Al verse, el tirador recorre la página una vez y la deja casi toda con Premium. */
function startCompare(box: HTMLElement, signal: AbortSignal): () => void {
  const range = box.querySelector('input')!
  const rest = Number(range.value)
  let frame = 0
  const at = (x: number) => {
    range.value = String(x)
    box.style.setProperty('--x', x.toFixed(2))
  }
  range.addEventListener(
    'input',
    () => {
      cancelAnimationFrame(frame)
      box.style.setProperty('--x', range.value)
    },
    { signal },
  )
  if (isStill()) return () => {}
  const from = 92
  at(from)
  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      seen.disconnect()
      const begin = performance.now() + 500
      const step = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - begin) / 1800))
        at(from + (rest - from) * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2))
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    },
    { threshold: 0.6 },
  )
  seen.observe(box)
  return () => {
    seen.disconnect()
    cancelAnimationFrame(frame)
  }
}

/**
 * Probar un tema solo cambia esta página: no se guarda, y al salir vuelve el de siempre. Con Premium,
 * elegirlo es ponerlo, como en «Apariencia».
 */
function startThemes(section: HTMLElement, signal: AbortSignal): () => void {
  const buttons = [...section.querySelectorAll<HTMLElement>('.perks__themes button')]
  const swatches = buttons.map((button) => button.querySelector<HTMLElement>('i')!)
  const premium = () => root.hasAttribute('data-premium')
  const current = () => resolveTheme(root.dataset.theme, { premium: true })
  let own = current()
  let tried: Theme | null = null

  const paint = () => {
    const now = current()
    // Lo cambió otro, como «Apariencia»: ese es ahora el suyo.
    if (tried !== now) tried = null
    if (!tried) own = now
    const pressed = premium() ? now : tried
    buttons.forEach((button, i) => {
      const theme = button.dataset.tryTheme
      button.setAttribute('aria-pressed', String(theme ? theme === pressed : !tried))
      if (!theme) swatches[i].dataset.theme = own
      swatches[i].dataset.mode = root.dataset.mode
    })
    section.dataset.theme = isPremiumTheme(now) ? now : 'ocre'
    section.dataset.mode = root.dataset.mode
  }
  for (const button of buttons)
    button.addEventListener(
      'click',
      () => {
        const { tryTheme } = button.dataset
        const theme = tryTheme ? resolveTheme(tryTheme, { premium: true }) : own
        if (premium()) return changeTheme(theme)
        tried = tryTheme ? theme : null
        root.dataset.theme = theme
      },
      { signal },
    )
  const look = new MutationObserver(paint)
  look.observe(root, { attributeFilter: ['data-theme', 'data-mode', 'data-premium'] })
  paint()
  return () => {
    look.disconnect()
    if (tried) root.dataset.theme = own
  }
}

export function start(section: HTMLElement): () => void {
  const stop = new AbortController()
  const ends = [
    startCompare(section.querySelector<HTMLElement>('.perks__compare')!, stop.signal),
    startThemes(section, stop.signal),
  ]
  return () => {
    stop.abort()
    for (const end of ends) end()
  }
}
