// Lo mínimo para pintar la capa del grupo (group-ui.ts) con DOM: `h` arma un nodo, `icon` un
// dibujo y `face` la cabeza de un personaje. Los textos entran siempre como texto, nunca como
// HTML: el nombre de un personaje lo escribe otra persona.

type Props = Record<string, string | number | boolean | null | undefined>
export type Child = Node | string | number | null | false | undefined

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue
    if (name === 'class') node.className = String(value)
    else node.setAttribute(name, value === true ? '' : String(value))
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue
    node.append(typeof child === 'object' ? child : String(child))
  }
  return node
}

const svg = (body: string, extra = '') =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${extra}>${body}</svg>`

/** Dibujos fijos del propio código: nada de lo que llega de la red entra aquí. */
const ICONS = {
  lock: svg(
    '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  ),
  tick: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  people: svg(
    '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.9-3.2 3.3-5 6.5-5s5.6 1.8 6.5 5"/><circle cx="17" cy="9.5" r="2.75"/><path d="M16.5 14.6c2.5.2 4.2 1.8 5 4.4"/>',
  ),
  chevron: `<svg class="gr-btn__c" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 6l4 4 4-4"/></svg>`,
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  copy: svg(
    '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5A2 2 0 0 0 13.5 4.5h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  ),
  star: svg(
    '<path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.9l-5.25 2.8 1-5.85L3.5 9.7l5.9-.9L12 3.5z"/>',
  ),
} as const

export function icon(name: keyof typeof ICONS): Element {
  const template = document.createElement('template')
  template.innerHTML = ICONS[name]
  return template.content.firstElementChild!
}

export interface Person {
  name: string
  head: string | null
}

/**
 * La cara de alguien del grupo: su cabeza o, sin clase, su inicial. `done` la pinta en color
 * (`is-done`) o en gris; sin `done`, siempre en color.
 */
export function face(person: Person, className = 'gr-face', done = true): HTMLElement {
  const span = h('span', { class: done ? `${className} is-done` : className })
  if (person.head) {
    span.append(h('img', { src: person.head, alt: '', width: 64, height: 64, decoding: 'async' }))
  } else {
    span.textContent = person.name.slice(0, 1).toUpperCase()
  }
  return span
}
