'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'

import { setSetting, useOverlaySettings, type OverlaySettings } from './settings'
import { overlaySettingsStrings as c } from './strings'

// Dibujado aquí y no traído de site/icons.tsx: un módulo que ya cargan las páginas, importado desde un
// trozo que baja aparte, les suma bytes a todas (members-progress.md).
export function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
      <g strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-2.88 1.2V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-2.9-1.2l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0-1.2-2.88H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.2-2.9l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 2.88-1.2V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 2.9 1.2l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0 1.2 2.88H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z" />
      </g>
    </svg>
  )
}

function Group<K extends keyof OverlaySettings>({
  name,
  value,
  legend,
  hint,
  options,
}: {
  name: K
  value: OverlaySettings[K]
  legend: string
  hint?: string
  options: Record<OverlaySettings[K], string>
}) {
  const id = useId()
  return (
    <fieldset className="ovset__g" aria-describedby={hint && `${id}-h`}>
      <legend>{legend}</legend>
      <div className="ovset__seg">
        {(Object.entries(options) as [OverlaySettings[K], string][]).map(([option, label]) => (
          <label key={option}>
            <input
              type="radio"
              name={`${id}-${name}`}
              checked={value === option}
              onChange={() => setSetting(name, option)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {hint && (
        <p className="ovset__hint" id={`${id}-h`}>
          {hint}
        </p>
      )}
    </fieldset>
  )
}

/** Los ajustes de la ventana, encima de ella. Cada cambio se aplica al momento. */
export function SettingsPanel({
  win,
  checklist,
  souls,
  leaving,
  onClose,
}: {
  win: Window
  /** La de la checklist tiene uno más: qué pasa al marcar «Hecha». */
  checklist?: boolean
  /** Los del Ocre, arriba, en lugar de las capturas: sus almas no tienen. */
  souls?: ReactNode
  leaving: boolean
  onClose: () => void
}) {
  const id = useId()
  const settings = useOverlaySettings()
  const close = useRef<HTMLButtonElement>(null)

  // El foco entra al panel; Escape lo cierra.
  useEffect(() => close.current?.focus(), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    win.document.addEventListener('keydown', onKey)
    return () => win.document.removeEventListener('keydown', onKey)
  }, [win, onClose])

  return (
    <section
      className="ovset"
      role="dialog"
      aria-labelledby={id}
      data-leaving={leaving ? '' : undefined}
      inert={leaving}
    >
      <header className="ovset__top">
        <h2 id={id}>{c.title}</h2>
        <button
          type="button"
          className="ov__tool"
          aria-label={c.close}
          ref={close}
          onClick={onClose}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>
      <div className="ovset__body">
        {souls ?? (
          <Group
            name="shots"
            value={settings.shots}
            legend={c.shots}
            hint={c.shotsHint}
            options={c.shotsOptions}
          />
        )}
        <Group name="size" value={settings.size} legend={c.size} options={c.sizeOptions} />
        <Group name="mode" value={settings.mode} legend={c.mode} options={c.modeOptions} />
        {checklist && (
          <Group name="after" value={settings.after} legend={c.after} options={c.afterOptions} />
        )}
        <p className="ovset__hint">{c.saved}</p>
      </div>
    </section>
  )
}
