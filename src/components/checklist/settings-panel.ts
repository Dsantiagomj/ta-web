// El panel de los ajustes de la checklist: baja la primera vez que se pulsa su botón. En el
// escritorio, una tarjeta a la derecha que deja viva la página, para ver cada cambio al momento; en
// el móvil, una hoja modal.
import {
  checklistSettings,
  DEFAULT_SETTINGS,
  onSettingsChange,
  setSettings,
  type SettingName,
} from './settings'
import { settingsPanelStrings as t } from './settings-strings'
import { stepSettingsPart } from './step-settings-part'

/** Los nombres de los radios empiezan así: solo tienen que ser únicos en la página. */
const FIELD = 'ckset-'
/** Los ajustes del panel: «Restablecer» no toca los demás. */
const NAMES = t.groups.flatMap(({ rows }) => rows.map(({ name }) => name))
const USUAL = Object.fromEntries(NAMES.map((name) => [name, DEFAULT_SETTINGS[name]]))

export interface SettingsPanel {
  toggle(): void
  destroy(): void
}

// Todo son textos del propio código: nada de fuera entra en este HTML.
const rowHtml = ({ name, label, hint, options }: (typeof t.groups)[number]['rows'][number]) =>
  `<fieldset class="ckset__row"${hint ? ` aria-describedby="ckset-h-${name}"` : ''}>
<legend class="sr-only">${label}</legend><div class="ckset__name" aria-hidden="true">${label}</div>
<div class="ckset__seg">${options
    .map(
      ([value, text]) =>
        `<label><input type="radio" name="${FIELD}${name}" value="${value}"><span>${text}</span></label>`,
    )
    .join('')}</div>
${hint ? `<p class="ckset__hint" id="ckset-h-${name}">${hint}</p>` : ''}</fieldset>`

const panelHtml = `<header class="ckset__top"><h2 id="ckset-t">${t.title}</h2>
<button type="button" class="ck-iconbtn" data-ckset-close aria-label="${t.close}"><svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
<div class="ckset__body">${t.groups
  .map(
    ({ title, rows }) =>
      `<section><h3 class="ckset__h">${title}</h3>${rows.map(rowHtml).join('')}</section>`,
  )
  .join('')}</div>
<footer class="ckset__foot"><p>${t.saved}</p><button type="button" class="ck-ghost" data-ckset-reset>${t.reset}</button></footer>`

export function createSettingsPanel(button: HTMLElement): SettingsPanel {
  const wide = window.matchMedia('(min-width: 64rem)')
  const panel = document.createElement('dialog')
  panel.className = 'ckset'
  panel.setAttribute('aria-labelledby', 'ckset-t')
  // En la capa de encima sin ser modal: nada de la página lo tapa y ella sigue viva.
  panel.setAttribute('popover', 'manual')
  panel.innerHTML = panelHtml
  document.body.append(panel)
  const closer = panel.querySelector<HTMLElement>('[data-ckset-close]')!
  const reset = panel.querySelector<HTMLButtonElement>('[data-ckset-reset]')!
  let open = false
  // Con el panel a la vista, el primer cambio de dentro del paso ya no espera a la red.
  stepSettingsPart.prepare()

  function paint() {
    const now = checklistSettings()
    for (const input of panel.querySelectorAll<HTMLInputElement>('input')) {
      input.checked = now[input.name.slice(FIELD.length) as SettingName] === input.value
    }
    reset.disabled = NAMES.every((name) => now[name] === USUAL[name])
  }

  function show() {
    open = true
    paint()
    panel.toggleAttribute('data-open', true)
    if (!wide.matches) panel.showModal()
    else if (panel.showPopover) panel.showPopover()
    else panel.show()
    button.setAttribute('aria-expanded', 'true')
    closer.focus({ preventScroll: true })
  }

  function hide(focus = true) {
    if (!open) return
    open = false
    panel.toggleAttribute('data-open', false)
    if (panel.open) panel.close()
    else panel.hidePopover?.()
    button.setAttribute('aria-expanded', 'false')
    if (focus) button.focus({ preventScroll: true })
  }

  panel.addEventListener('click', (event) => {
    const target = event.target as Element
    if (target.closest('[data-ckset-close]')) return hide()
    if (target.closest('[data-ckset-reset]')) {
      // El botón se apaga al pulsarlo: sin esto, el foco se perdería.
      closer.focus({ preventScroll: true })
      return setSettings(USUAL)
    }
    // Un clic en el propio <dialog> fuera de su rectángulo es en su fondo.
    if (target !== panel || !panel.open) return
    const box = panel.getBoundingClientRect()
    if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right) hide()
  })
  // El gesto o el botón «atrás» de Android cierran la hoja sin Escape: el estado sigue al <dialog>.
  panel.addEventListener('close', () => hide())
  panel.addEventListener('change', ({ target }) => {
    if (!(target instanceof HTMLInputElement)) return
    setSettings({ [target.name.slice(FIELD.length)]: target.value })
  })
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return
    // Un diálogo de la página abierto encima (copia de seguridad, reiniciar) se cierra primero.
    if ([...document.querySelectorAll('dialog[open]')].some((dialog) => dialog !== panel)) return
    // Lo cierra hide(), que apaga también el botón y devuelve el foco.
    event.preventDefault()
    hide()
  }
  // Entre tarjeta y hoja no hay paso intermedio: al cambiar de ancho se cierra.
  const onWide = () => hide(false)
  document.addEventListener('keydown', onKeyDown)
  wide.addEventListener('change', onWide)
  const offSettings = onSettingsChange(paint)

  return {
    toggle: () => (open ? hide() : show()),
    destroy() {
      offSettings()
      document.removeEventListener('keydown', onKeyDown)
      wide.removeEventListener('change', onWide)
      button.setAttribute('aria-expanded', 'false')
      panel.remove()
    },
  }
}
