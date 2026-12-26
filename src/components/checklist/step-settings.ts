// Los ajustes que cambian el paso abierto (DESIGN.md, Checklist settings): los objetos que ya tienes,
// las misiones hechas, las opcionales y las almas del Ocre. El servidor pinta el paso entero, con lo
// que piden estos ajustes oculto (StepDetail); aquí solo se oculta y se enseña. Un paso guardado de
// antes, sin esas piezas, se queda entero.
import { progressStrings as s } from './progress-strings'
import { checklistSettings, onSettingsChange } from './settings'

/** Lo que tarda en irse lo que se oculta: `--duration-exit` (theme.css). */
const EXIT_MS = 150
/** Lo que se ve el ✓ de un objeto recién marcado antes de que se vaya. */
const TICK_MS = 650
/** Lo que ocupa sitio en un paso: al irse algo, lo demás va hasta su sitio nuevo. */
const BLOCKS = '.ck-sec, .ck-needs__g, .ck-need, .ck-rowlist > .row, .ck-q, [data-ck-line]'

const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]
const boxOf = (row: Element) => row.querySelector<HTMLInputElement>('[data-own]')
const seen = (el: Element) => !el.closest('[hidden]')

export interface StepSettings {
  /** Pinta los pasos de la página; `animate`: lo cambió quien lee, no la carga ni otra pestaña. */
  paint(animate: boolean): void
  destroy(): void
}

export function startStepSettings(): StepSettings {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  /** Lo que se volvió a enseñar solo en un paso: «N:needs», «N:optional». */
  const revealed = new Set<string>()
  /** Los objetos recién marcados, que aún enseñan su ✓. */
  const ticked = new Map<Element, ReturnType<typeof setTimeout>>()
  const leaving = new Map<Element, ReturnType<typeof setTimeout>>()

  const keyOf = (step: HTMLElement, kind: string) => `${step.dataset.step}:${kind}`

  /** Qué se oculta y qué dicen los avisos, según los ajustes y lo marcado. */
  function plan(step: HTMLElement) {
    const now = checklistSettings()
    const hidden = new Map<HTMLElement, boolean>()
    const lines: [HTMLElement, string, boolean][] = []
    const lineOf = (kind: string) => step.querySelector<HTMLElement>(`[data-ck-line="${kind}"]`)

    const needs = lineOf('needs')
    if (needs) {
      const on = now.owned === 'hide'
      const open = revealed.has(keyOf(step, 'needs'))
      const rows = $$('.ck-need', needs.closest('.ck-sec')!)
      const have = rows.filter((row) => boxOf(row)?.checked && !ticked.has(row))
      for (const row of rows) hidden.set(row, on && !open && have.includes(row))
      for (const group of $$('.ck-needs__g', needs.closest('.ck-sec')!)) {
        hidden.set(
          group,
          $$('.ck-need', group).every((row) => hidden.get(row)),
        )
      }
      hidden.set(needs, !on || !have.length)
      lines.push([needs, s.step.owned(have.length, have.length === rows.length), open])
    }

    const optional = lineOf('optional')
    if (optional) {
      const on = now.optional === 'hide'
      const open = revealed.has(keyOf(step, 'optional'))
      const list = optional.closest('.ck-sec')!
      const rows = $$('.ck-q[data-optional]', list)
      for (const row of rows) hidden.set(row, on && !open)
      const none = on && !open && rows.length === $$('.ck-q', list).length
      for (const part of $$('.ck-q__howto, .ck-qs', list)) hidden.set(part, none)
      hidden.set(optional, !on)
      lines.push([optional, s.step.optional(rows.length), open])
    }

    // Los jefes de las almas no se repiten en «Jefes»: sin las almas, salen ahí.
    const souls = step.querySelector<HTMLElement>('.ck-souls')
    const bosses = $$('[data-ck-soul-boss], [data-ck-bosses="souls"]', step)
    if (souls && bosses.length) {
      const off = now.souls === 'hide'
      hidden.set(souls, off)
      for (const boss of bosses) hidden.set(boss, !off)
    }
    return { hidden, lines, fold: now.quests === 'fold' }
  }

  /** Pliega una misión: quedan su nombre y su ✓, y «Ver objetivos» si los tiene. */
  function foldQuest(row: HTMLElement, fold: boolean, open = false) {
    row.toggleAttribute('data-fold', fold)
    const peek = row.querySelector<HTMLElement>('[data-ck-peek]')
    const route = row.querySelector<HTMLElement>('.ck-route')
    if (!peek || !route) return
    const text = open ? s.step.hideObjectives : s.step.objectives
    peek.hidden = !fold
    peek.textContent = text
    peek.setAttribute('aria-label', s.step.objectivesOf(text, row.dataset.qName ?? ''))
    peek.setAttribute('aria-expanded', String(open))
    route.hidden = fold && !open
  }

  /** Cambia algo del paso y lleva cada pieza de donde estaba a donde queda; lo nuevo aparece. */
  function glide(step: HTMLElement, animate: boolean, change: () => void) {
    const moving = animate && !calm.matches && step.hasAttribute('data-open')
    const blocks = moving ? $$(BLOCKS, step) : []
    const before = new Map(
      blocks.filter(seen).map((el) => [el as Element, el.getBoundingClientRect()] as const),
    )
    change()
    const moved = new Map<Element, { x: number; y: number }>()
    for (const el of blocks) {
      if (!seen(el)) continue
      const was = before.get(el)
      const around = moved.get(el.parentElement?.closest(BLOCKS) ?? step)
      if (!was) {
        // Con su bloque entero nuevo, basta con el fundido de él.
        if (before.has(el.parentElement?.closest(BLOCKS) ?? step) || !around) {
          el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
        }
        continue
      }
      const is = el.getBoundingClientRect()
      const by = { x: was.left - is.left, y: was.top - is.top }
      moved.set(el, by)
      const [x, y] = [by.x - (around?.x ?? 0), by.y - (around?.y ?? 0)]
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue
      el.animate?.([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
        duration: 220,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      })
    }
  }

  function apply(step: HTMLElement, animate: boolean) {
    clearTimeout(leaving.get(step))
    leaving.delete(step)
    const { hidden, lines, fold } = plan(step)
    const focus = document.activeElement
    glide(step, animate, () => {
      for (const [el, off] of hidden) {
        el.hidden = off
        el.removeAttribute('data-leave')
      }
      for (const [line, text, open] of lines) {
        const [label, button] = line.children
        label!.textContent = text
        button!.textContent = open ? s.step.hide : s.step.show
        button!.setAttribute('aria-expanded', String(open))
      }
      for (const row of $$('.ck-q', step)) {
        const folded = fold && row.dataset.state === 'done'
        if (row.hasAttribute('data-fold') !== folded) foldQuest(row, folded)
      }
    })
    if (focus && step.contains(focus) && !seen(focus)) refocus(step, focus)
  }

  /** Lo que tenía el foco se fue: pasa al objeto que sigue o, sin ninguno, al aviso. */
  function refocus(step: HTMLElement, from: Element) {
    const section = from.closest('.ck-sec')
    const boxes = section ? $$<HTMLInputElement>('[data-own]', section).filter(seen) : []
    const after = boxes.find(
      (box) => from.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING,
    )
    const line = section?.querySelector<HTMLElement>('[data-ck-line]:not([hidden]) button')
    ;(after ?? boxes[0] ?? line)?.focus({ preventScroll: true })
  }

  function paintStep(step: HTMLElement, animate: boolean) {
    const going =
      animate && !calm.matches && step.hasAttribute('data-open')
        ? [...plan(step).hidden].filter(([el, off]) => off && seen(el)).map(([el]) => el)
        : []
    if (!going.length) return apply(step, animate)
    for (const el of going) el.setAttribute('data-leave', '')
    clearTimeout(leaving.get(step))
    leaving.set(
      step,
      setTimeout(() => apply(step, true), EXIT_MS),
    )
  }

  const paint = (animate: boolean) => {
    for (const step of $$('article.ck-step')) paintStep(step, animate)
  }

  function onClick({ target }: MouseEvent) {
    if (!(target instanceof Element)) return
    const step = target.closest<HTMLElement>('article.ck-step')
    if (!step) return
    const peek = target.closest('[data-ck-peek]')
    if (peek) {
      const row = peek.closest<HTMLElement>('.ck-q')!
      const open = peek.getAttribute('aria-expanded') !== 'true'
      return glide(step, true, () => foldQuest(row, true, open))
    }
    const line = target.closest('button')?.closest<HTMLElement>('[data-ck-line]')
    if (!line) return
    const key = keyOf(step, line.dataset.ckLine ?? '')
    if (!revealed.delete(key)) revealed.add(key)
    paintStep(step, true)
  }

  // En captura: lo recién marcado se apunta antes de que la isla del progreso repinte.
  function onChange({ target }: Event) {
    if (!(target instanceof HTMLInputElement) || !target.matches('.ck-need [data-own]')) return
    const row = target.closest('.ck-need')!
    clearTimeout(ticked.get(row))
    ticked.delete(row)
    if (!target.checked || checklistSettings().owned === 'show') return
    ticked.set(
      row,
      setTimeout(() => {
        ticked.delete(row)
        const step = row.closest<HTMLElement>('article.ck-step')
        if (step) paintStep(step, true)
      }, TICK_MS),
    )
  }

  document.addEventListener('click', onClick)
  document.addEventListener('change', onChange, true)
  const offSettings = onSettingsChange((changed) => {
    if (changed.includes('owned') || changed.includes('optional')) revealed.clear()
    paint(true)
  })

  return {
    paint,
    destroy() {
      offSettings()
      document.removeEventListener('click', onClick)
      document.removeEventListener('change', onChange, true)
      for (const timer of [...ticked.values(), ...leaving.values()]) clearTimeout(timer)
    },
  }
}
