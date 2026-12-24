// El contenido del panel del grupo (PREM-7): crear, creado, el grupo y el candado de Premium.
// Solo construye nodos; quien los usa (group-ui.ts) atiende los clics por sus `data-gr-*` y lo baja al
// acercarse al botón del grupo.
import type { Character } from '@/lib/checklists/progress/character'

import type { Group, GroupData } from './group-api'
import { face, h, icon, type Child } from './group-dom'
import type { MemberView } from './group-model'
import { groupPanelStrings as s } from './group-panel-strings'
import { groupStrings } from './group-strings'

export { groupPanelStrings } from './group-panel-strings'

export interface PanelModel {
  data: GroupData
  active: Character
  views: MemberView[]
  /** Recién creado: enseña el enlace con «Listo» en vez del grupo. */
  created: boolean
  /** Lo que espera confirmación: el personaje a sacar, `leave` o `delete`. */
  confirm: string | null
  /** El código de `groupPanelStrings.errors` del último fallo. */
  error: string | null
  now: number
}

const ratio = (el: HTMLElement, value: number) => {
  el.style.setProperty('--r', String(value))
  return el
}

const head = (title: string) =>
  h(
    'div',
    { class: 'gr-panel__hd' },
    h('p', { class: 'gr-panel__t', id: 'gr-panel-h' }, title),
    h(
      'button',
      { type: 'button', class: 'gr-x', 'aria-label': s.close, 'data-gr-close': true },
      icon('close'),
    ),
  )

const button = (label: Child, attrs: Record<string, string | boolean>, className: string) =>
  h('button', { type: 'button', class: `gr-b ${className}`, ...attrs }, label)

const premiumLink = (label: string) =>
  h('a', { class: 'gr-b gr-b--prem', href: '/premium' }, icon('star'), label)

const error = (code: string | null) =>
  code
    ? h(
        'p',
        { class: 'gr-err', role: 'alert' },
        s.errors[code as keyof typeof s.errors] ?? s.errors.other,
      )
    : null

const ask = (text: string, yes: string, yesValue: string) =>
  h(
    'div',
    { class: 'gr-ask', role: 'group', 'aria-label': s.ask.group },
    h('p', {}, text),
    h(
      'div',
      { class: 'gr-ask__b' },
      button(yes, { 'data-gr-yes': yesValue }, 'gr-b--danger'),
      button(s.ask.cancel, { 'data-gr-no': true }, 'gr-b--ghost'),
    ),
  )

/** Los nodos que hay: lo que no se pinta (`null`, `false`) se descarta. */
const nodes = (...items: (Node | null | false)[]): Node[] =>
  items.filter((item): item is Node => !!item)

const owner = (group: Group) => group.members.find((m) => m.owner)

function memberRow(view: MemberView, group: Group, model: PanelModel): Node[] {
  const { member } = view
  const rows: Node[] = []
  const tags = [
    member.you && h('span', { class: 'gr-tag' }, groupStrings.member.you),
    member.owner && h('span', { class: 'gr-tag gr-tag--soft' }, groupStrings.member.owner),
  ]
  const progress = h(
    'span',
    { class: 'gr-m__p' },
    ratio(h('span', { class: 'gr-mini', 'aria-hidden': true }), view.pct / 100),
    h('span', {}, groupStrings.member.percent(view.pct)),
    h(
      'span',
      { class: 'gr-m__step' },
      view.next === null ? groupStrings.member.finished : groupStrings.member.step(view.next),
    ),
  )
  const kick =
    group.owner && !member.owner && model.confirm !== member.profile
      ? h(
          'button',
          {
            type: 'button',
            class: 'gr-link gr-link--quiet',
            'data-gr-kick': member.profile,
            'aria-label': groupStrings.member.kickLabel(member.name),
          },
          groupStrings.member.kick,
        )
      : null
  rows.push(
    h(
      'li',
      { class: member.you ? 'gr-m is-me' : 'gr-m' },
      face(member, 'gr-m__face'),
      h(
        'span',
        { class: 'gr-m__x' },
        h('span', { class: 'gr-m__n' }, h('b', {}, member.name), ...tags),
        progress,
      ),
      kick,
    ),
  )
  if (model.confirm === member.profile) {
    const row = h('li', {})
    row.append(ask(s.ask.kick(member.name), groupStrings.member.kick, member.profile))
    rows.push(row)
  }
  return rows
}

function inviteBlock(group: Group, model: PanelModel): Node {
  const first = owner(group)
  if (!group.owner) {
    return h('p', { class: 'gr-note' }, s.invite.onlyOwner(first?.name ?? ''))
  }
  if (group.paused) {
    return h(
      'div',
      { class: 'gr-inv gr-inv--off' },
      h('p', { class: 'gr-k' }, s.invite.title),
      h('p', { class: 'gr-note' }, s.paused.invite),
      premiumLink(s.paused.cta),
    )
  }
  if (group.members.length >= group.max) {
    return h(
      'div',
      { class: 'gr-inv' },
      h('p', { class: 'gr-k' }, s.invite.title),
      h('p', { class: 'gr-note' }, s.invite.full(group.max)),
    )
  }
  if (!group.invite) return h('div', {})
  const expires = s.invite.expires(Date.parse(group.invite.expiresAt) - model.now)
  return h(
    'div',
    { class: 'gr-inv' },
    h('p', { class: 'gr-k', id: 'gr-inv-k' }, s.invite.title),
    h(
      'div',
      { class: 'gr-linkbox' },
      h('input', {
        type: 'text',
        readonly: true,
        value: `${location.origin}/grupo/${group.invite.code}`,
        'aria-labelledby': 'gr-inv-k',
        'data-gr-url': true,
      }),
      h(
        'button',
        { type: 'button', class: 'gr-b gr-b--solid', 'data-gr-copy': true },
        icon('copy'),
        h('span', {}, s.invite.copy),
      ),
    ),
    h('p', { class: 'gr-note' }, `${expires} ${s.invite.needsAccount}`),
    h('button', { type: 'button', class: 'gr-link', 'data-gr-newlink': true }, s.invite.renew),
  )
}

function foot(group: Group, model: PanelModel): Node {
  if (model.confirm === 'leave') {
    return ask(s.ask.leave(owner(group)?.name ?? ''), s.ask.leaveYes, 'leave')
  }
  if (model.confirm === 'delete') return ask(s.ask.delete, s.ask.deleteYes, 'delete')
  return group.owner
    ? h(
        'button',
        { type: 'button', class: 'gr-link gr-link--danger', 'data-gr-ask': 'delete' },
        s.foot.delete,
      )
    : h(
        'button',
        { type: 'button', class: 'gr-link gr-link--danger', 'data-gr-ask': 'leave' },
        s.foot.leave,
      )
}

/** Lo que va dentro del panel según el papel de quien mira. */
export function panelContent(model: PanelModel): Node[] {
  const { data, active } = model
  const group = data.group
  if (group) {
    if (model.created) {
      return nodes(
        head(s.created.title),
        h('p', { class: 'gr-p' }, s.created.text),
        error(model.error),
        inviteBlock(group, model),
        button(s.created.done, { 'data-gr-done': true }, 'gr-b--ghost gr-b--wide'),
      )
    }
    const total = group.members.length
    const list = h('ul', { class: 'gr-list' })
    for (const view of model.views) list.append(...memberRow(view, group, model))
    return nodes(
      head(s.panel.title),
      group.owner && group.paused && h('p', { class: 'gr-warn' }, s.paused.warning),
      error(model.error),
      h(
        'div',
        { class: 'gr-count' },
        h('span', {}, s.panel.count(total, group.max)),
        ratio(h('span', { class: 'gr-count__bar', 'aria-hidden': true }), total / group.max),
      ),
      list,
      inviteBlock(group, model),
      h('div', { class: 'gr-foot' }, foot(group, model)),
    )
  }
  if (!data.premium) {
    return nodes(
      head(s.locked.title),
      h('p', { class: 'gr-p' }, s.locked.text),
      premiumLink(s.locked.cta),
      h('p', { class: 'gr-note' }, s.locked.invited),
    )
  }
  return nodes(
    head(s.create.title),
    h('p', { class: 'gr-p' }, s.create.text),
    h(
      'div',
      { class: 'gr-with' },
      face(active, 'gr-m__face'),
      h('span', {}, `${s.create.with} `, h('b', {}, active.name)),
    ),
    h('p', { class: 'gr-note' }, s.create.privacy),
    error(model.error),
    button(s.create.submit, { 'data-gr-create': true }, 'gr-b--solid gr-b--wide'),
  )
}
