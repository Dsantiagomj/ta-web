// Checklists en grupo (PREM-7; DESIGN.md, Checklists en grupo): sobre la página de una checklist,
// quién del grupo hizo cada paso. Lo carga checklist-ui.ts con import() solo con sesión (cuando
// `ta-web:character` ya tiene los personajes de la cuenta), así que quien no entró no descarga
// nada de esto (la página de una checklist va a 180 KB de JavaScript).
//
// El grupo es del personaje activo en esta checklist: otro personaje ve «Hacer en grupo». Lo
// del personaje activo sale del progreso de este navegador y cambia al marcar; los demás,
// de `GET /api/grupos`, que se vuelve a leer al arrancar, al cambiar de personaje, al abrir el
// panel y al volver a la pestaña. Cada uno marca lo suyo: aquí no se escribe progreso de nadie.
import { copyText } from '@/components/ui/copy-text'
import { showToast } from '@/components/ui/toast'
import {
  activeCharacter,
  onCharacterChange,
  readCharacters,
  type Character,
} from '@/lib/checklists/progress/character'
import { onProgressChange } from '@/lib/checklists/progress/follow'
import { readProgress } from '@/lib/checklists/progress/store'
import { onDemand } from '@/lib/site/on-demand'

import { groupsApi, GroupError, type GroupData } from './group-api'
import { face, h, icon } from './group-dom'
import { createLayer } from './group-layer'
import { createMount } from './group-mount'
import { localDone, MAX_FACES, memberViews } from './group-model'
import { groupStrings as s } from './group-strings'
import './group.css'
import { safeStorage } from './progress-shared'

export interface GroupOptions {
  checklistId: number
  /** El stepId de cada paso: el del paso N es `stepIds[N - 1]`. */
  stepIds: string[]
  /** Vuelve a aplicar el buscador y los filtros a la lista (checklist-ui.ts). */
  refilter(): void
}

export interface GroupUi {
  /** Si el paso N pasa el filtro «Falta alguien del grupo». */
  matches(n: number): boolean
  /** Lo que dice la lista vacía por ese filtro, o null. */
  emptyText(): string | null
  /** Vuelve a pintar el grupo en la página: acaba de llegar un paso. */
  repaint(): void
  destroy(): void
}

const COPIED_MS = 1800

/** Lo del panel, con sus textos: baja al acercarse al botón. */
const panelPart = onDemand(() => import('./group-panel'))

export function startGroup({ checklistId, stepIds, refilter }: GroupOptions): GroupUi {
  const small = () => window.matchMedia('(max-width: 40rem)').matches
  const layer = createLayer(stepIds, small)
  let characters = readCharacters(safeStorage)
  /** Lo que dijo el servidor para el personaje activo; null mientras no lo sabe. */
  let data: GroupData | null = null
  let created = false
  let confirm: string | null = null
  let errorCode: string | null = null
  let onlyMissing = false
  let busy = false
  /** Se pulsó el botón y el panel aún baja; seguir con otra cosa lo cancela. */
  let opening = false
  let ticket = 0
  let copiedTimer: ReturnType<typeof setTimeout> | undefined

  const active = (): Character | undefined => activeCharacter(characters)

  // ---------- el botón y el panel ----------
  const root = h('div', { class: 'gr' })
  const btn = h('button', {
    type: 'button',
    class: 'gr-btn',
    'aria-haspopup': 'dialog',
    'aria-expanded': 'false',
    'aria-controls': 'gr-panel',
    'data-gr-btn': true,
  })
  const scrim = h('div', { class: 'gr-scrim', hidden: true, 'data-gr-scrim': true })
  const panel = h('div', {
    class: 'gr-panel',
    id: 'gr-panel',
    role: 'dialog',
    'aria-labelledby': 'gr-panel-h',
    tabindex: '-1',
    hidden: true,
  })
  btn.addEventListener('pointerenter', panelPart.prepare)
  btn.addEventListener('focus', panelPart.prepare)
  root.append(btn, scrim, panel)
  const mount = createMount(root)

  const isOpen = () => !panel.hidden

  function views() {
    const group = data?.group
    const me = active()
    if (!group || !me) return []
    return memberViews(
      group.members,
      stepIds,
      me.id,
      localDone(readProgress(safeStorage).steps, stepIds),
    )
  }

  function paintButton() {
    const group = data?.group
    if (group) {
      const shown = group.members.slice(0, MAX_FACES)
      btn.replaceChildren(
        // Las caras se montan unas sobre otras a propósito: el lint de maquetación no las cuenta
        // como solapadas.
        h(
          'span',
          { class: 'gr-btn__faces', 'data-layout-lint-ignore': '' },
          ...shown.map((m) => face(m)),
        ),
        h('span', { class: 'gr-btn__t' }, s.button.group),
        h('span', { class: 'gr-btn__n' }, group.members.length),
      )
      btn.insertAdjacentHTML('beforeend', icon('chevron').outerHTML)
      btn.setAttribute('aria-label', s.button.label(group.members.length))
      btn.removeAttribute('data-locked')
      return
    }
    const locked = !data?.premium
    btn.replaceChildren(
      icon('people'),
      h('span', { class: 'gr-btn__t' }, s.button.make),
      ...(locked ? [h('span', { class: 'gr-btn__lock' }, icon('lock'))] : []),
    )
    btn.removeAttribute('aria-label')
    btn.toggleAttribute('data-locked', locked)
  }

  function paintPanel() {
    const me = active()
    const part = panelPart.now
    if (!data || !me || !part) return
    panel.replaceChildren(
      ...part.panelContent({
        data,
        active: me,
        views: views(),
        created,
        confirm,
        error: errorCode,
        now: Date.now(),
      }),
    )
  }

  /** Pinta lo que depende de los datos: el botón, la lista y, si está abierto, el panel. */
  function paintAll() {
    const me = active()
    if (!me || !data) {
      closePanel(false)
      layer.paint(null, false)
      mount.hide()
      return
    }
    mount.show()
    paintButton()
    layer.paint(data.group ? views() : null, onlyMissing && Boolean(data.group))
    if (isOpen()) paintPanel()
  }

  function setOpen(on: boolean) {
    panel.hidden = !on
    scrim.hidden = !(on && small())
    btn.setAttribute('aria-expanded', String(on))
  }

  function openPanel() {
    layer.closePop(false)
    if (panelPart.now) return showPanel()
    opening = true
    panelPart.load().then(
      () => opening && root.isConnected && showPanel(),
      () => {
        if (opening) showToast(s.openFailed)
        opening = false
      },
    )
  }

  function showPanel() {
    opening = false
    created = false
    confirm = null
    errorCode = null
    paintPanel()
    setOpen(true)
    panel.focus()
    void load()
  }

  function closePanel(focus: boolean) {
    opening = false
    if (!isOpen()) return
    setOpen(false)
    confirm = null
    created = false
    if (focus) btn.focus()
  }

  /** Devuelve el foco a un control del panel que se acaba de repintar. */
  const refocus = (selector: string) =>
    (
      panel.querySelector<HTMLElement>(selector) ??
      panel.querySelector<HTMLElement>('[data-gr-close]')
    )?.focus()

  // ---------- leer y escribir ----------
  async function load() {
    const me = active()
    if (!me) return
    const mine = ++ticket
    try {
      const next = await groupsApi.read(checklistId, me.id)
      // Una respuesta vieja (otro personaje, o anterior a un cambio nuestro) no pisa a la nueva.
      if (mine !== ticket) return
      const same = JSON.stringify(next) === JSON.stringify(data)
      data = next
      errorCode = null
      if (!same) paintAll()
      if (!same && onlyMissing) refilter()
    } catch (error) {
      if (mine !== ticket) return
      console.error(error)
      if (isOpen()) {
        errorCode = 'load'
        paintPanel()
      }
    }
  }

  /** Un cambio en el servidor: una vez a la vez, y si falla lo dice en el panel. */
  async function change(
    run: (me: Character, current: NonNullable<GroupData['group']>) => Promise<void>,
  ) {
    const me = active()
    const group = data?.group
    if (busy || !me || !group) return
    busy = true
    try {
      await run(me, group)
    } catch (error) {
      fail(error)
    } finally {
      busy = false
    }
  }

  /** Los textos del panel: solo se piden desde él, así que ya bajó. */
  const texts = () => panelPart.now!.groupPanelStrings

  function fail(error: unknown) {
    const code = error instanceof GroupError ? error.code : 'other'
    errorCode = code in texts().errors ? code : 'other'
    confirm = null
    if (code === 'not_found') void load()
    if (isOpen()) paintPanel()
  }

  /**
   * Lo que el servidor dijo ya vale más que cualquier lectura que salió antes: se aplica sobre
   * lo último que hay (una lectura pudo llegar mientras tanto) y las que siguen en camino se
   * descartan.
   */
  function settle(next: GroupData | ((current: GroupData) => GroupData)) {
    ticket += 1
    if (typeof next === 'function') {
      if (data) data = next(data)
    } else data = next
    errorCode = null
  }

  async function create() {
    const me = active()
    if (busy || !me) return
    busy = true
    try {
      settle(await groupsApi.create(checklistId, me.id))
      created = true
      confirm = null
      paintAll()
      refocus('[data-gr-copy]')
    } catch (error) {
      fail(error)
    } finally {
      busy = false
    }
  }

  const renew = () =>
    change(async (_me, group) => {
      const invite = await groupsApi.renew(group.id)
      settle((now) => ({
        ...now,
        group: now.group && { ...now.group, invite },
      }))
      paintAll()
      refocus('[data-gr-copy]')
      showToast(texts().toast.renewed)
    })

  const kick = (profile: string) =>
    change(async (_me, group) => {
      const gone = group.members.find((m) => m.profile === profile)
      await groupsApi.removeMember(group.id, profile)
      settle((now) => ({
        ...now,
        group: now.group && {
          ...now.group,
          members: now.group.members.filter((m) => m.profile !== profile),
        },
      }))
      confirm = null
      paintAll()
      refocus('[data-gr-close]')
      if (gone) showToast(texts().toast.kicked(gone.name))
    })

  /** Salir (el personaje activo) o, si lo hace quien lo creó, borrar el grupo entero. */
  const leave = (deleting: boolean) =>
    change(async (me, group) => {
      if (deleting) await groupsApi.remove(group.id)
      else await groupsApi.removeMember(group.id, me.id)
      settle((now) => ({ ...now, group: null }))
      closePanel(false)
      paintAll()
      btn.focus()
      showToast(deleting ? texts().toast.deleted : texts().toast.left)
    })

  async function copy(button: HTMLElement) {
    const input = panel.querySelector<HTMLInputElement>('[data-gr-url]')
    const group = data?.group
    if (!input || !group?.invite) return
    input.select()
    const ok = await copyText(input.value, {
      copied: texts().toast.copied(
        texts().invite.expires(Date.parse(group.invite.expiresAt) - Date.now()),
      ),
      failed: texts().toast.copyFailed,
    })
    if (!ok) return
    const label = button.querySelector('span')
    if (label) {
      label.textContent = texts().invite.copied
      clearTimeout(copiedTimer)
      copiedTimer = setTimeout(() => {
        if (label.isConnected) label.textContent = texts().invite.copy
      }, COPIED_MS)
    }
  }

  // ---------- eventos ----------
  const ask = (what: string) => {
    confirm = what
    paintPanel()
    refocus('[data-gr-yes]')
  }

  const inPanel = new WeakSet<Event>()
  function onPanelClick(event: MouseEvent) {
    inPanel.add(event)
    const target = (event.target as Element).closest<HTMLElement>('button, a')
    if (!target) return
    const { dataset } = target
    if ('grClose' in dataset) return closePanel(true)
    if ('grCreate' in dataset) return void create()
    if ('grDone' in dataset) {
      created = false
      paintPanel()
      return refocus('[data-gr-close]')
    }
    if ('grCopy' in dataset) return copy(target)
    if ('grNewlink' in dataset) return void renew()
    if (dataset.grKick) return ask(dataset.grKick)
    if (dataset.grAsk) return ask(dataset.grAsk)
    if ('grNo' in dataset) {
      const was = confirm
      confirm = null
      paintPanel()
      return refocus(
        was === 'leave' || was === 'delete' ? '[data-gr-ask]' : `[data-gr-kick="${was}"]`,
      )
    }
    if (dataset.grYes) {
      const what = dataset.grYes
      if (what === 'leave' || what === 'delete') return void leave(what === 'delete')
      void kick(what)
    }
  }

  function onClick(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    // Un clic del panel que lo repintó (el botón pulsado ya no está en el DOM) no es «fuera».
    if (!target || inPanel.has(event)) return
    if (target.closest('[data-gr-btn]')) {
      layer.closePop(false)
      return isOpen() || opening ? closePanel(false) : openPanel()
    }
    // Si el panel aún baja, cualquier otro clic es seguir con otra cosa.
    opening = false
    const stack = target.closest<HTMLElement>('.gr-stack')
    if (stack) {
      closePanel(false)
      return layer.togglePop(stack)
    }
    if (target.closest('[data-gr-only]')) {
      onlyMissing = !onlyMissing
      paintAll()
      return refilter()
    }
    if (target.closest('[data-gr-pop]')) return
    // Fuera del panel (en el escritorio; en el móvil lo hace el telón).
    if (!small() && !target.closest('.gr')) closePanel(false)
    if (layer.popOpen() && !small()) layer.closePop(false)
  }
  scrim.addEventListener('click', () => closePanel(true))
  panel.addEventListener('click', onPanelClick)

  /** El foco se fue a otro sitio (Tab, el buscador) mientras el panel bajaba: no se lo quita. */
  function onFocusIn(event: FocusEvent) {
    if (event.target !== btn) opening = false
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    if (layer.popOpen()) return layer.closePop(true)
    closePanel(true)
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') void load()
  }

  /** Cambió el personaje activo (lo apunta la cuenta en `ta-web:character`). */
  function characterChanged() {
    const before = active()?.id
    characters = readCharacters(safeStorage)
    const now = active()?.id
    if (now === before) return
    const wasOnly = onlyMissing
    ticket += 1
    data = null
    onlyMissing = false
    paintAll()
    if (wasOnly) refilter()
    if (now) void load()
  }

  function progressChanged() {
    if (!data?.group) return
    paintAll()
    if (onlyMissing) refilter()
  }
  const stopProgress = onProgressChange(progressChanged)

  document.addEventListener('click', onClick)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('visibilitychange', onVisible)
  const stopCharacter = onCharacterChange(characterChanged)
  void load()

  return {
    matches: (n) => !onlyMissing || !data?.group || !layer.everyone(n),
    emptyText: () => (onlyMissing && data?.group && layer.missing() === 0 ? s.onlyEmpty : null),
    repaint: () => {
      if (data?.group) paintAll()
    },
    destroy() {
      opening = false
      stopProgress()
      document.removeEventListener('click', onClick)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', onVisible)
      stopCharacter()
      clearTimeout(copiedTimer)
      ticket += 1
      layer.destroy()
      mount.hide()
    },
  }
}
