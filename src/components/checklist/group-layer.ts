// La capa del grupo sobre la lista de pasos (PREM-7): la franja «En el grupo», las caras de cada
// fila con su detalle de quién lo hizo, el filtro «Falta alguien del grupo» y las píldoras del
// detalle de cada paso. Lo pinta group-ui.ts con lo que cuenta group-model.ts; aquí no hay
// estado de red y nunca se marca nada por nadie.
import { face, h, icon } from './group-dom'
import { MAX_FACES, type MemberView } from './group-model'
import { groupStrings as s } from './group-strings'

const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]

/** El número de un paso, de su fila o de su detalle. */
const stepOf = (el: HTMLElement) => Number(el.dataset.n ?? el.dataset.step)

/** Hasta `MAX_FACES` caras y el «+N» de las que no caben. */
function faces(views: MemberView[], stepId: string): Node[] {
  const shown = views.slice(0, MAX_FACES).map((v) => face(v.member, 'gr-face', v.done.has(stepId)))
  return views.length > MAX_FACES
    ? [...shown, h('span', { class: 'gr-face__more' }, s.row.more(views.length - MAX_FACES))]
    : shown
}

export interface Layer {
  /** Pinta (o, con `null`, quita) todo lo del grupo. */
  paint(views: MemberView[] | null, only: boolean): void
  /** Abre o cierra el detalle de quién hizo el paso de esa fila. */
  togglePop(stack: HTMLElement): void
  popOpen(): boolean
  closePop(focus: boolean): void
  /** Cuántos pasos le faltan a alguien del grupo. */
  missing(): number
  /** Si el paso N lo hicieron todos. */
  everyone(n: number): boolean
  destroy(): void
}

export function createLayer(stepIds: string[], small: () => boolean): Layer {
  let views: MemberView[] | null = null
  let strip: HTMLElement | null = null
  let only: HTMLButtonElement | null = null
  let pop: HTMLElement | null = null
  let popScrim: HTMLElement | null = null
  let popFrom: HTMLElement | null = null
  let popStep = 0
  const all = new Set<number>()

  const idOf = (n: number) => stepIds[n - 1] ?? ''

  function paintStrip(list: MemberView[]) {
    const host = document.querySelector('.ck-strip')
    if (!host) return
    if (!strip) {
      strip = h(
        'div',
        { class: 'gr-strip' },
        h('span', { class: 'gr-strip__k' }, s.strip.title),
        h('ul', { class: 'gr-strip__list' }),
      )
    }
    if (strip.parentElement !== host) host.append(strip)
    strip.querySelector('ul')!.replaceChildren(
      ...list.map((v) =>
        h(
          'li',
          { class: v.member.you ? 'gr-mate is-me' : 'gr-mate' },
          face(v.member),
          // Un nombre largo se corta con puntos suspensivos; el title lo lleva entero (UX-07).
          h('span', { class: 'gr-mate__n', title: v.member.name }, v.member.name),
          h('span', { class: 'gr-mate__p' }, s.strip.percent(v.pct)),
          h(
            'span',
            { class: 'sr-only' },
            `, ${v.next === null ? s.member.finished : s.member.step(v.next)}`,
          ),
        ),
      ),
    )
  }

  function paintRows(list: MemberView[]) {
    for (const row of $$('.ck-row')) {
      const n = stepOf(row)
      const id = idOf(n)
      const did = list.filter((v) => v.done.has(id))
      const missing = list.filter((v) => !v.done.has(id)).map((v) => v.member.name)
      const everyone = missing.length === 0
      if (everyone) all.add(n)
      else all.delete(n)
      row.classList.add('gr-row')
      let stack = row.querySelector<HTMLButtonElement>('.gr-stack')
      if (!stack) {
        stack = h('button', {
          type: 'button',
          class: 'gr-stack',
          'aria-haspopup': 'dialog',
          'aria-expanded': 'false',
          // Las caras se montan unas sobre otras a propósito: el lint de maquetación no las
          // cuenta como solapadas.
          'data-layout-lint-ignore': '',
        })
        row.append(stack)
      }
      stack.toggleAttribute('data-all', everyone)
      stack.setAttribute('aria-label', s.row.label(n, did.length, list.length, missing))
      stack.replaceChildren(...faces(list, id))
    }
  }

  function paintDetails(list: MemberView[]) {
    for (const article of $$('.ck-step[data-step]')) {
      const n = stepOf(article)
      const id = idOf(n)
      const title = article.querySelector('.ck-dh__title')
      if (!title) continue
      let box = article.querySelector<HTMLElement>('.gr-dh')
      if (!box) {
        box = h('div', { class: 'gr-dh' })
        title.after(box)
      }
      const pills = list.map((v) => {
        const did = v.done.has(id)
        return h(
          'li',
          { class: did ? 'gr-pill is-done' : 'gr-pill' },
          face(v.member, 'gr-face', did),
          // Un nombre largo se corta con puntos suspensivos; el title lo lleva entero (UX-07).
          h('span', { class: 'gr-pill__n', title: v.member.name }, v.member.name),
          did
            ? h(
                'span',
                { class: 'gr-pill__t' },
                icon('tick'),
                h('span', { class: 'sr-only' }, ` ${s.detail.did}`),
              )
            : h('span', { class: 'sr-only' }, s.detail.missing),
        )
      })
      box.replaceChildren(
        h('span', { class: 'gr-dh__k' }, s.detail.title),
        h('ul', { class: 'gr-dh__list' }, ...pills),
        ...(list.every((v) => v.done.has(id))
          ? [h('span', { class: 'gr-dh__all' }, s.detail.all)]
          : []),
      )
    }
  }

  function paintToggle(pressed: boolean, missing: number) {
    const filter = document.querySelector('.ck-filter')
    if (!filter) return
    if (!only) {
      only = h(
        'button',
        { type: 'button', class: 'gr-only', 'data-gr-only': true },
        icon('people'),
        h('span', {}, s.only),
        h('span', { class: 'ck-seg__c', 'data-gr-onlyc': true }),
      )
    }
    if (only.previousElementSibling !== filter) filter.after(only)
    only.hidden = false
    only.setAttribute('aria-pressed', String(pressed))
    only.querySelector('[data-gr-onlyc]')!.textContent = String(missing)
  }

  function renderPop() {
    if (!pop || !views || !popFrom) return
    const row = popFrom.closest<HTMLElement>('.ck-row')
    const label = row?.querySelector('.ck-row__t')?.textContent ?? ''
    const id = idOf(popStep)
    pop.replaceChildren(
      h('p', { class: 'gr-pop__t', id: 'gr-pop-t' }, s.pop.title(popStep, label)),
      h(
        'ul',
        { class: 'gr-pop__list' },
        ...views.map((v) => {
          const did = v.done.has(id)
          const status = did
            ? [icon('tick'), s.pop.did]
            : [v.next === null ? s.pop.finished : s.pop.next(v.next)]
          return h(
            'li',
            { class: did ? 'gr-pop__pj is-done' : 'gr-pop__pj' },
            face(v.member, 'gr-face', did),
            h(
              'span',
              { class: 'gr-pop__n' },
              v.member.name,
              v.member.you && h('small', {}, ` ${s.pop.you}`),
            ),
            h('span', { class: 'gr-pop__s' }, ...status),
          )
        }),
      ),
      h('p', { class: 'gr-pop__note' }, s.pop.note),
    )
  }

  function place() {
    if (!pop || !popFrom || small()) return
    const r = popFrom.getBoundingClientRect()
    const w = pop.offsetWidth
    const height = pop.offsetHeight
    const left = Math.min(window.innerWidth - w - 12, Math.max(12, r.right - w))
    let top = r.bottom + 6
    if (top + height > window.innerHeight - 12) top = Math.max(12, r.top - height - 6)
    pop.style.setProperty('--gr-left', `${left}px`)
    pop.style.setProperty('--gr-top', `${top}px`)
  }

  const onScroll = () => {
    if (!small()) closePop(false)
  }

  function closePop(focus: boolean) {
    if (!pop || pop.hidden) return
    pop.hidden = true
    if (popScrim) popScrim.hidden = true
    window.removeEventListener('scroll', onScroll, true)
    const from = popFrom
    popFrom = null
    if (from) {
      from.setAttribute('aria-expanded', 'false')
      if (focus) from.focus()
    }
  }

  function togglePop(stack: HTMLElement) {
    if (!views) return
    const same = popFrom === stack
    closePop(false)
    if (same) return
    if (!pop) {
      popScrim = h('div', { class: 'gr-scrim', hidden: true, 'data-gr-pop-scrim': true })
      popScrim.addEventListener('click', () => closePop(true))
      pop = h('div', {
        class: 'gr-pop',
        role: 'dialog',
        'aria-labelledby': 'gr-pop-t',
        hidden: true,
        tabindex: '-1',
        'data-gr-pop': true,
      })
      document.body.append(popScrim, pop)
    }
    popFrom = stack
    popStep = stepOf(stack.closest<HTMLElement>('.ck-row')!)
    stack.setAttribute('aria-expanded', 'true')
    renderPop()
    pop.hidden = false
    if (small() && popScrim) popScrim.hidden = false
    place()
    window.addEventListener('scroll', onScroll, true)
    pop.focus()
  }

  function clear() {
    closePop(false)
    strip?.remove()
    only?.remove()
    for (const el of $$('.gr-stack, .gr-dh')) el.remove()
    for (const row of $$('.ck-row.gr-row')) row.classList.remove('gr-row')
    all.clear()
  }

  return {
    paint(next, pressed) {
      views = next
      if (!next) return clear()
      paintStrip(next)
      paintRows(next)
      paintDetails(next)
      paintToggle(pressed, stepIds.length - all.size)
      if (popFrom && !popFrom.isConnected) closePop(false)
      else renderPop()
    },
    togglePop,
    popOpen: () => Boolean(pop && !pop.hidden),
    closePop,
    missing: () => stepIds.length - all.size,
    everyone: (n) => all.has(n),
    destroy() {
      clear()
      pop?.remove()
      popScrim?.remove()
      pop = popScrim = strip = only = null
    },
  }
}
