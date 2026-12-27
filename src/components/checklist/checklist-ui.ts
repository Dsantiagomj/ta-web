// La isla de la página de una checklist, aparte de ChecklistIsland.tsx, que la carga con
// import(): la ruta /<slug> lleva sus islas a las guías de misión, de logro y de Dofus, que van
// justas de presupuesto (como souls-ui.ts).

import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { onCharacterChange, readCharacters } from '@/lib/checklists/progress/character'
import { readProgress } from '@/lib/checklists/progress/store'
import { checklistTotalsUrl, stepOrder } from '@/lib/checklists/step-url'
import { fold } from '@/lib/text/fold'

import type { GroupUi } from './group-ui'
import { checklistIslandStrings as s } from './island-strings'
import type { ProgressUi } from './progress-ui'
import { followSteps } from './resume-step'
import { checklistSettings, onSettingsChange } from './settings'
import type { SettingsPanel } from './settings-panel'
import { clearSettings, paintSettings, relist, rowOffset } from './settings-view'
import { stepSettingsPart, stepSettingsWanted } from './step-settings-part'
import { StaleFragment } from './fragment'
import { createStepLoader, stepAfter } from './step-loader'
import { createTotalsLoader } from './totals-loader'

/** Cuánto sigue a la vista el paso de antes mientras llega el nuevo: si es rápido, no hay esqueleto. */
const HOLD_MS = 150
/** Cuánto se queda el puntero en un paso antes de pedirlo por si lo abre. */
const HOVER_MS = 80

/**
 * Arranca la isla sobre el HTML del servidor: las pestañas, el paso abierto al lado de la lista
 * (en el móvil, en una hoja abajo), que llega del servidor al abrirlo, la búsqueda y el progreso.
 * `latest` da los datos más recientes de la checklist. Devuelve con qué pararla.
 */
export function startChecklist(latest: () => ChecklistIslandData): () => void {
  const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
    root.querySelector<T & Element>(selector)
  const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
    ...root.querySelectorAll<T & Element>(selector),
  ]
  const wide = window.matchMedia('(min-width: 64rem)')
  const pane = $('[data-ck-pane]')
  const sheet = $<HTMLDialogElement>('[data-ck-sheet]')
  const list = $('.ck-list')
  const search = $<HTMLInputElement>('[data-ck-q]')
  const status = $('[data-ck-status]')
  const empty = $('[data-ck-empty]')
  if (!pane || !sheet || !list) return () => {}
  const root = pane.closest('.ck')
  // El esqueleto del paso que llega, o el aviso de que no llegó (StepPlaceholder).
  const placeholder = $('[data-ck-placeholder]', pane)
  const fit = search ? fitPlaceholder(search) : undefined
  let current = 0
  let tab = 'diario'
  let stopped = false
  let ready = false
  let progress: ProgressUi | null = null
  let group: GroupUi | null = null
  let settings: SettingsPanel | null = null
  paintSettings()
  const version = {
    slug: latest().slug,
    stamp: latest().stamp ?? '',
    preview: location.pathname.startsWith('/vista-previa/'),
  }
  const totals = createTotalsLoader({
    hold: $('[data-ck-totals]'),
    url: checklistTotalsUrl(version),
    order: stepOrder(latest().steps.map(([stepId]) => stepId)),
    onArrive: (part) => progress?.adopt(part),
  })
  const loader = createStepLoader({
    ...version,
    stepIds: latest().steps.map(([stepId]) => stepId),
    pane,
    onArrive: (step) => {
      progress?.adopt(step)
      group?.repaint()
    },
  })
  // Sin la isla llevan a la página de cada paso (/<slug>/paso/N); con ella, lo abren aquí.
  for (const link of $$<HTMLAnchorElement>('a[data-pick]')) {
    link.setAttribute('href', `#paso-${link.dataset.pick}`)
  }

  // Las pestañas: los enlaces pasan a ser pestañas y cada parte su panel.
  const tabs = $$<HTMLAnchorElement>('[data-tab]')
  $('[data-ck-tabs]')?.setAttribute('role', 'tablist')
  for (const link of tabs) {
    const panel = $(`#ck-p-${link.dataset.tab}`)
    link.id = `ck-t-${link.dataset.tab}`
    link.setAttribute('role', 'tab')
    link.setAttribute('aria-controls', `ck-p-${link.dataset.tab}`)
    panel?.setAttribute('role', 'tabpanel')
    panel?.setAttribute('aria-labelledby', link.id)
  }
  const selectTab = (name: string, focus = false) => {
    tab = name
    for (const link of tabs) {
      const on = link.dataset.tab === name
      link.setAttribute('aria-selected', String(on))
      link.tabIndex = on ? 0 : -1
      if (on && focus) link.focus()
    }
    for (const panel of $$('[data-panel]')) {
      panel.toggleAttribute('data-active', panel.dataset.panel === name)
    }
    search?.closest('label')?.toggleAttribute('hidden', name !== 'diario')
    if (name === 'obj') totals.load()
  }
  selectTab('diario')
  /** Cambia de pestaña a petición de quien lee: la dirección dice dónde está. */
  const showTab = (name: string, focus = false) => {
    selectTab(name, focus)
    const hash = name !== 'diario' ? `#ck-p-${name}` : current ? `#paso-${current}` : ''
    history.replaceState(null, '', hash || location.pathname + location.search)
  }

  /** Devuelve a su sitio en el panel lo que estaba en la hoja: un paso o el esqueleto. */
  const restore = () => {
    for (const step of $$('.ck-step', sheet)) {
      pane.insertBefore(step, stepAfter(pane, Number(step.dataset.step)))
    }
    if (placeholder && sheet.contains(placeholder)) pane.append(placeholder)
  }
  let hold: ReturnType<typeof setTimeout> | undefined
  /** Enseña `view` (un paso o el esqueleto) en el panel o, en el móvil, en la hoja. */
  const show = (view: HTMLElement, sheetOk: boolean) => {
    clearTimeout(hold)
    for (const other of $$('.ck-step, [data-ck-placeholder]')) {
      other.toggleAttribute('data-open', other === view)
    }
    restore()
    if (wide.matches) {
      if (sheet.open) sheet.close()
    } else if (sheetOk) {
      sheet.append(view)
      sheet.setAttribute('aria-label', s.step(current))
      if (!sheet.open) sheet.showModal()
    }
    const scroll = $('.ck-step__scroll', view)
    if (scroll) scroll.scrollTop = 0
  }
  /** El esqueleto del paso N o, con `failed`, el aviso con «Reintentar». */
  const showPlaceholder = (n: number, sheetOk: boolean, failed = false) => {
    if (!placeholder) return
    placeholder.toggleAttribute('data-error', failed)
    const state = $('[data-ck-placeholder-status]', placeholder)
    const alert = $('[data-ck-placeholder-alert]', placeholder)
    if (state) state.textContent = failed ? '' : s.stepLoading(n)
    if (alert) alert.textContent = failed ? s.stepFailed(n) : ''
    show(placeholder, sheetOk)
  }
  /** El paso que falló ya no es el de esta página: la checklist cambió con ella abierta. */
  let stale = false
  /** Pide el paso N y lo enseña al llegar, si sigue siendo el elegido. */
  const openLater = (n: number, sheetOk: boolean) => {
    // Con otro paso a la vista se espera un momento; al arrancar, el CSS ya enseñaba el esqueleto
    // (:target), y al reintentar se ve el aviso.
    const reading = !placeholder?.hasAttribute('data-open') && (wide.matches || sheet.open)
    if (ready && reading) {
      hold = setTimeout(() => showPlaceholder(n, sheetOk), HOLD_MS)
    } else showPlaceholder(n, sheetOk)
    pane.setAttribute('aria-busy', 'true')
    loader.load(n).then(
      (step) => {
        if (stopped || current !== n) return
        pane.removeAttribute('aria-busy')
        // En el móvil, una hoja que se cerró mientras cargaba se queda cerrada.
        show(step, sheet.open)
        prefetch(n + 1)
      },
      (error: unknown) => {
        if (stopped) return
        console.error(error)
        if (current !== n) return
        pane.removeAttribute('aria-busy')
        stale = error instanceof StaleFragment
        showPlaceholder(n, sheet.open, true)
      },
    )
  }
  /** Pide un paso por si se abre; si falla, se volverá a pedir al abrirlo. */
  const prefetch = (n: number) => {
    if (n >= 1 && n <= latest().steps.length) loader.load(n).catch(() => {})
  }
  const pick = (
    n: number,
    { reveal = false, sheetOk = true, keepTab = false, hash = true, instant = false } = {},
  ) => {
    if (!$(`.ck-row[data-n="${n}"]`)) return
    if (tab !== 'diario' && !keepTab) selectTab('diario')
    current = n
    for (const row of $$('.ck-row')) {
      row.setAttribute('aria-current', String(Number(row.dataset.n) === n))
    }
    // Con los pasos hechos ocultos, el que se deja de leer ya puede irse de la lista.
    if (progress && checklistSettings().done === 'hide') filter()
    clearTimeout(hold)
    const step = loader.get(n)
    if (step) {
      pane.removeAttribute('aria-busy')
      show(step, sheetOk)
    } else openLater(n, sheetOk)
    if (hash) history.replaceState(null, '', `#paso-${n}`)
    const row = $(`.ck-row[data-n="${n}"]`)
    if (reveal && row && wide.matches) {
      const top = list.scrollTop + rowOffset(list, row)
      list.scrollTo({ top, behavior: instant ? 'instant' : 'smooth' })
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const filter = () => {
    const query = search?.value.trim() ?? ''
    const words = fold(query).split(/\s+/).filter(Boolean)
    let shown = 0
    for (const row of $$('.ck-row')) {
      const n = Number(row.dataset.n)
      const text = row.dataset.search ?? ''
      const match =
        words.every((word) => (/^\d+$/.test(word) ? n === Number(word) : text.includes(word))) &&
        (progress?.matches(n) ?? true) &&
        (group?.matches(n) ?? true)
      row.hidden = !match
      if (match) shown++
    }
    const filtered = progress?.emptyText() ?? group?.emptyText() ?? null
    if (empty) {
      empty.hidden = shown > 0
      empty.textContent = shown ? '' : query ? s.searchEmpty(query) : (filtered ?? '')
    }
    if (status) status.textContent = query || filtered ? s.searchFound(shown) : ''
  }
  const onInput = () => {
    clearTimeout(timer)
    timer = setTimeout(filter, 140)
  }

  /** Abre o cierra el panel de los ajustes, que baja la primera vez. */
  const toggleSettings = (button: HTMLElement) => {
    if (settings) return settings.toggle()
    import('./settings-panel')
      .then(({ createSettingsPanel }) => {
        if (stopped || settings) return
        settings = createSettingsPanel(button)
        settings.toggle()
      })
      .catch((error: unknown) => console.error(error))
  }

  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target) return
    if (target.closest('[data-ck-close]')) {
      sheet.close()
      return
    }
    const settingsButton = target.closest<HTMLElement>('[data-ck-settings]')
    if (settingsButton) {
      toggleSettings(settingsButton)
      return
    }
    if (target.closest('[data-ck-retry]')) {
      // La dirección ya lleva #paso-N: la página nueva abre ese paso.
      if (stale) location.reload()
      else openLater(current, sheet.open)
      return
    }
    if (target.closest('[data-ck-totals-retry]')) {
      totals.retry()
      return
    }
    // Un clic en el propio <dialog> puede caer en su fondo o en un hueco de la hoja: solo
    // el de fuera de su rectángulo la cierra.
    if (target === sheet) {
      const box = sheet.getBoundingClientRect()
      const inside =
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom
      if (!inside) sheet.close()
      return
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const tabLink = target.closest<HTMLElement>('[data-tab]')
    if (tabLink) {
      event.preventDefault()
      showTab(tabLink.dataset.tab ?? 'diario')
      return
    }
    const picker = target.closest<HTMLElement>('[data-pick]')
    if (picker) {
      event.preventDefault()
      pick(Number(picker.dataset.pick), { reveal: true })
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target instanceof Element ? event.target : null
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
    if (target?.closest('[data-ck-tabs]') && /^Arrow(Left|Right)$/.test(event.key)) {
      event.preventDefault()
      const names = tabs.map((link) => link.dataset.tab ?? '')
      const at = names.indexOf(tab)
      showTab(names[(at + step + names.length) % names.length], true)
      return
    }
    // Las flechas recorren la lista. En el escritorio abren cada paso al lado; en el móvil
    // solo mueven el foco, e Intro abre la hoja (abrirla quitaría el foco de la lista).
    const row = target?.closest<HTMLElement>('.ck-row')
    if (row && /^Arrow(Up|Down)$/.test(event.key)) {
      event.preventDefault()
      const visible = $$('.ck-row:not([hidden])')
      const next = visible[visible.indexOf(row) + step]
      if (!next) return
      if (wide.matches) pick(Number(next.dataset.n), { reveal: true })
      $<HTMLAnchorElement>('a', next)?.focus()
    }
  }

  // Con el puntero parado en un paso o en la pestaña Objetos, o al pulsarlos, se pide ya: al soltar suele estar aquí.
  let hover: ReturnType<typeof setTimeout> | undefined
  const onPointer = (event: PointerEvent) => {
    clearTimeout(hover)
    const target = event.target instanceof Element ? event.target : null
    const n = Number(target?.closest<HTMLElement>('a[data-pick]')?.dataset.pick)
    const ask = n
      ? () => prefetch(n)
      : target?.closest('[data-tab="obj"]')
        ? () => totals.load()
        : null
    if (!ask) return
    if (event.type === 'pointerdown') ask()
    else if (event.pointerType === 'mouse') hover = setTimeout(ask, HOVER_MS)
  }

  // Al cerrar la hoja, el foco vuelve al paso de la lista.
  const onClose = () => $<HTMLAnchorElement>(`.ck-row[data-n="${current}"] a`)?.focus()
  // La ventana pasa de móvil a escritorio o al revés con un paso abierto.
  const onWide = () => current && pick(current, { sheetOk: false })

  // La dirección manda: #paso-N abre ese paso y #ck-p-… esa pestaña. En el escritorio, el
  // Diario tiene siempre un paso abierto: si no dice otro, el siguiente por hacer o el primero,
  // según los ajustes. Cuál es el siguiente lo sabe el progreso, que llega aparte; con el primero
  // sin hacer es él, y no hay nada que esperar.
  const fromHash = Number(/^#paso-(\d+)$/.exec(location.hash)?.[1])
  const hashTab = /^#ck-p-([a-z]+)$/.exec(location.hash)?.[1]
  const asked = Boolean($(`.ck-row[data-n="${fromHash}"]`))
  const toNext = !asked && checklistSettings().open === 'next' && firstStepDone(latest())
  if (asked) pick(fromHash, { reveal: true })
  else {
    if (wide.matches) {
      if (!toNext) pick(1, { keepTab: true, hash: false })
      else if (placeholder) show(placeholder, false)
    }
    if (hashTab && tabs.some((link) => link.dataset.tab === hashTab)) selectTab(hashTab)
  }
  // Hasta aquí el CSS enseñaba lo que pide la dirección (:target, checklist.css); desde ahora
  // manda la isla, que ya abrió eso mismo: nada cambia en la pantalla.
  root?.setAttribute('data-ck-ready', '')
  ready = true
  /** Abre el siguiente paso por hacer, si nadie eligió otro mientras llegaba el progreso. */
  const openNext = (next: number) => {
    if (!toNext || current) return
    if (wide.matches) {
      pick(next || 1, { reveal: true, keepTab: true, hash: false, instant: true })
    } else if (next > 1 && tab === 'diario' && window.scrollY === 0) {
      // En el móvil no se abre la hoja sola: la lista llega a la altura de ese paso.
      const row = $(`.ck-row[data-n="${next}"]`)
      row?.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }
  const offSettings = onSettingsChange((changed) => {
    if (!changed.some((name) => name === 'done' || name === 'list' || name === 'size')) return
    relist(list, () => {
      paintSettings()
      if (changed.includes('done')) progress?.followDone()
    })
  })

  // El progreso guardado en el navegador: las casillas, la franja y los filtros. Se carga
  // aparte: la isla va también en las demás páginas de /<slug>, que no lo necesitan.
  // Los ajustes de dentro del paso, si los hay, bajan a la vez: los arranca el progreso.
  if (stepSettingsWanted()) stepSettingsPart.prepare()
  import('./progress-ui')
    .then(({ startProgress }) => {
      if (stopped) return
      progress = startProgress(latest(), {
        pick: (n) => {
          const row = $<HTMLElement>(`.ck-row[data-n="${n}"]`)
          if (row?.hidden) {
            if (search) search.value = ''
            filter()
          }
          pick(n, { reveal: true })
        },
        refilter: filter,
        current: () => current,
      })
      // Al arrancar, el progreso filtra antes de que `progress` exista y todo pasa: se filtra ya aquí.
      if (checklistSettings().done === 'hide') relist(list, filter)
      openNext(progress.next())
    })
    .catch((error: unknown) => {
      console.error(error)
      // Sin progreso no hay siguiente: el primero, que la página ya lleva.
      if (!stopped) openNext(1)
    })

  // El grupo (PREM-7): solo con sesión, o sea, cuando la cuenta ya apuntó sus personajes en
  // `ta-web:character` (puede ser ahora o cuando termine de arrancar). Quien no entró no
  // descarga nada de esto.
  let groupLoading = false
  const hasAccount = () => {
    const storage = localStore()
    // Sin localStorage no hay cuenta que apunte personajes.
    return storage !== null && readCharacters(storage) !== null
  }
  const syncGroup = () => {
    if (stopped) return
    if (!hasAccount()) {
      // Cerró la sesión: el grupo se va con ella.
      group?.destroy()
      group = null
      return
    }
    if (group || groupLoading) return
    groupLoading = true
    import('./group-ui')
      .then(({ startGroup }) => {
        groupLoading = false
        if (stopped || group || !hasAccount()) return
        const data = latest()
        group = startGroup({
          checklistId: data.checklistId,
          stepIds: data.steps.map(([stepId]) => stepId),
          refilter: filter,
        })
      })
      .catch((error: unknown) => {
        groupLoading = false
        console.error(error)
      })
  }
  const offCharacter = onCharacterChange(syncGroup)
  const offSteps = followSteps()
  syncGroup()

  document.addEventListener('click', onClick)
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('pointerover', onPointer)
  document.addEventListener('pointerdown', onPointer)
  search?.addEventListener('input', onInput)
  // Lo escrito antes de que llegara la isla (o lo que el navegador restaura al volver atrás)
  // no disparó ningún input que oír: se filtra ya.
  if (search?.value.trim()) filter()
  sheet.addEventListener('close', onClose)
  wide.addEventListener('change', onWide)
  return () => {
    stopped = true
    progress?.destroy()
    group?.destroy()
    settings?.destroy()
    offSettings()
    clearSettings()
    offCharacter()
    offSteps()
    clearTimeout(timer)
    clearTimeout(hold)
    clearTimeout(hover)
    restore()
    loader.destroy()
    totals.destroy()
    document.removeEventListener('click', onClick)
    document.removeEventListener('keydown', onKeyDown)
    document.removeEventListener('pointerover', onPointer)
    document.removeEventListener('pointerdown', onPointer)
    search?.removeEventListener('input', onInput)
    sheet.removeEventListener('close', onClose)
    wide.removeEventListener('change', onWide)
    fit?.disconnect()
  }
}

/** Si el primer paso de la checklist está hecho: entonces el siguiente por hacer es otro. */
const firstStepDone = ({ steps }: ChecklistIslandData) =>
  readProgress(safeStorage).steps[steps[0]?.[0] ?? '']?.done === true

/**
 * El texto de ejemplo largo del buscador («Buscar paso por número o texto») si cabe en el campo;
 * si no, el corto de `data-short` («Buscar paso»). En el móvil el largo salía cortado (UX-17).
 * Se mide el texto con la fuente del campo cada vez que el campo cambia de ancho.
 */
export function fitPlaceholder(input: HTMLInputElement): ResizeObserver | undefined {
  // El largo se guarda aparte: si la isla vuelve a arrancar (la vista previa del panel) con el
  // campo estrecho, el `placeholder` ya es el corto.
  const long = input.dataset.long ?? input.placeholder
  input.dataset.long = long
  const short = input.dataset.short
  const context = document.createElement('canvas').getContext?.('2d')
  if (!short || !context || typeof ResizeObserver === 'undefined') return undefined
  const observer = new ResizeObserver(() => {
    const style = getComputedStyle(input)
    context.font = style.font
    const free = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    input.placeholder = context.measureText(long).width <= free ? long : short
  })
  observer.observe(input)
  return observer
}
