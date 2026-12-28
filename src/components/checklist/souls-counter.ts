// El contador de almas del Ocre (PREM-6; DESIGN.md, Souls checklist, Counter). Lo pinta souls-ui
// sobre el mismo HTML que sirve el servidor para todos (ISR): con Premium, «−», el número y «+» en
// cada tarjeta que se tiene; sin Premium, lo que se contó se ve sin botones; con cuenta gratis,
// una línea con candado, que dice también que la vista por región es de Premium. Vive en el trozo perezoso de souls-ui: nada de esto entra en los
// compartidos. Aquí solo se pinta; guardar el número es de souls-ui (save, mark).
import { readCharacters } from '@/lib/checklists/progress/character'
import { soulCount } from '@/lib/checklists/progress/souls'
import { SOUL_COUNT_MAX, type Progress } from '@/lib/checklists/progress/store'

import { safeStorage } from './progress-shared'
import { counterStrings as s } from './counter-strings'

/** Qué se ve junto a cada alma: los botones, solo el número, la línea del candado o nada. */
export type CounterMode = 'edit' | 'show' | 'lock' | 'none'

export interface CounterInput {
  /** `data-premium` en <html>, lo que pone la cabecera con /api/me. */
  premium: boolean
  /** Hay sesión: existe `ta-web:character`. */
  signedIn: boolean
  /** El personaje activo es de solo ver (sin Premium solo uno guarda progreso). */
  locked: boolean
  progress: Progress
}

/**
 * Qué enseñar. Con Premium y un personaje que se puede cambiar, los botones. Si no, lo contado
 * (2 o más) se ve sin botones; sin nada contado, la cuenta gratis ve la línea del candado y sin
 * cuenta no se ve nada nuevo.
 */
export function counterMode({ premium, signedIn, locked, progress }: CounterInput): CounterMode {
  if (premium && !locked) return 'edit'
  if (Object.keys(progress.soulCounts ?? {}).some((id) => soulCount(progress, Number(id)) >= 2)) {
    return 'show'
  }
  return signedIn && !premium ? 'lock' : 'none'
}

export const isPremium = () => document.documentElement.hasAttribute('data-premium')
export const isSignedIn = () => readCharacters(safeStorage) !== null

const LOCK =
  '<svg class="sl-lock__i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>'

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string) {
  const node = document.createElement(tag)
  node.className = className
  return node
}

/** El número cambia con un fundido corto; sin movimiento, a secas. */
function bump(node: HTMLElement, reduce: boolean) {
  if (reduce || typeof node.animate !== 'function') return
  node.animate(
    [
      { opacity: 0.35, transform: 'translateY(0.25rem)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 160, easing: 'cubic-bezier(.23, 1, .32, 1)' },
  )
}

function stepper(name: string): HTMLElement {
  const box = el('div', 'sl-soul__cnt')
  box.dataset.slCnt = 'edit'
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', s.group(name))
  const button = (by: -1 | 1, label: string, glyph: string) => {
    const b = el('button', 'sl-cnt__b hit-target')
    b.type = 'button'
    b.dataset.slStep = String(by)
    b.setAttribute('aria-label', label)
    b.textContent = glyph
    return b
  }
  const out = el('output', 'sl-cnt__n')
  out.setAttribute('aria-live', 'polite')
  box.append(button(-1, s.less(name), '−'), out, button(1, s.more(name), '+'))
  return box
}

function readOnly(n: number): HTMLElement {
  const badge = el('span', 'sl-soul__cnt sl-soul__cnt--ro')
  badge.dataset.slCnt = 'show'
  badge.setAttribute('role', 'img')
  badge.setAttribute('aria-label', s.stones(n))
  badge.textContent = s.times(n)
  return badge
}

export interface Counters {
  /**
   * Pone el contador de cada tarjeta y la línea del candado según el modo. `regionLock`: se pulsó
   * «Por región» sin Premium; sin la línea de la cuenta gratis, sale la de la vista por región.
   */
  paint(mode: CounterMode, progress: Progress, regionLock?: boolean): void
  /** La línea del candado parpadea: se pulsó otra vez lo que no se puede usar. */
  flash(): void
}

/**
 * El contador sobre las tarjetas que da `rows` (cambian al llegar la vista por región); la línea
 * del candado va detrás de `.sl-tools`, una sola. Pinta en su sitio: el botón que se pulsa sigue
 * siendo el mismo y no pierde el foco.
 */
export function createCounters(rows: () => HTMLElement[], reduce: () => boolean): Counters {
  let line: HTMLElement | null = null
  const painted = new Set<HTMLElement>()

  function clear(row: HTMLElement) {
    const old = row.querySelector<HTMLElement>('[data-sl-cnt]')
    if (!old) return painted.delete(row)
    // Si el foco estaba en un botón que se va, va a la casilla y no se pierde.
    if (old.contains(document.activeElement)) {
      row.querySelector<HTMLElement>('[data-sl-own]')?.focus({ preventScroll: true })
    }
    old.remove()
    painted.delete(row)
  }

  function paintRow(row: HTMLElement, mode: CounterMode, progress: Progress) {
    const n = soulCount(progress, Number(row.dataset.soul))
    const kind = mode === 'edit' && n >= 1 ? 'edit' : mode !== 'lock' && n >= 2 ? 'show' : null
    const current = row.querySelector<HTMLElement>('[data-sl-cnt]')
    if (!kind || current?.dataset.slCnt !== kind) {
      if (current) clear(row)
      if (!kind) return
    }
    let node = row.querySelector<HTMLElement>('[data-sl-cnt]')
    if (!node) {
      const name = row.querySelector('.sl-soul__n')?.textContent ?? ''
      node = kind === 'edit' ? stepper(name) : readOnly(n)
      row.append(node)
      painted.add(row)
    }
    if (kind === 'edit') {
      const out = node.querySelector<HTMLElement>('output')
      if (out && out.textContent !== String(n)) {
        const first = out.textContent === ''
        out.textContent = String(n)
        if (!first) bump(out, reduce())
      }
      const more = node.querySelector<HTMLElement>('[data-sl-step="1"]')
      more?.setAttribute('aria-disabled', String(n >= SOUL_COUNT_MAX))
    } else {
      node.textContent = s.times(n)
      node.setAttribute('aria-label', s.stones(n))
    }
  }

  /** Lo que dice la línea que hay. */
  let lineSaid: string | null = null

  function paintLine(said: string | null) {
    if (said !== lineSaid) {
      line?.remove()
      line = null
    }
    lineSaid = said
    const tools = document.querySelector('.sl-tools')
    if (!said || !tools || line?.isConnected) return
    line = el('p', 'sl-lock')
    line.dataset.slLock = ''
    line.innerHTML = LOCK
    const text = document.createElement('span')
    text.append(`${said} `)
    const link = document.createElement('a')
    link.href = '/premium'
    link.textContent = s.seePremium
    text.append(link)
    line.append(text)
    tools.after(line)
  }

  return {
    flash() {
      if (!line || reduce() || typeof line.animate !== 'function') return
      line.animate([{ opacity: 0.35 }, { opacity: 1 }], {
        duration: 700,
        easing: 'cubic-bezier(.23, 1, .32, 1)',
      })
    },
    paint(mode, progress, regionLock = false) {
      document.querySelector('.sl-win')?.toggleAttribute('data-sl-counting', mode === 'edit')
      paintLine(mode === 'lock' ? s.lock : regionLock ? s.regionLock : null)
      if (mode === 'lock' || mode === 'none') {
        for (const row of [...painted]) clear(row)
        return
      }
      for (const row of rows()) paintRow(row, mode, progress)
    },
  }
}
