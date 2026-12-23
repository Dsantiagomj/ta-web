'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import type { ImportRow } from '@/lib/progress-sync/import'
import type { SignOutChoice } from '@/lib/progress-sync/signout'

import './import-dialog.css'
import { importStrings as s } from './import-strings'

export type ImportPhase =
  'choose' | 'uploading' | 'done' | 'failed' | 'full' | 'session' | 'read-only'

export interface ImportDialogProps {
  rows: ImportRow[]
  /** Si quedan claves antiguas de checklists sin abrir. */
  legacy: boolean
  profileName: string
  /** Los personajes que pueden recibirlo (UX-02); con más de uno, el miembro elige. */
  targets?: { id: string; name: string }[]
  /** El marcado al abrir: el principal. */
  target?: string
  /** Un aviso sobre la elección, como un personaje que dejó de guardar. */
  notice?: string
  phase: ImportPhase
  /** Cuánto de lo elegido ha confirmado ya el servidor, de 0 a 1. */
  ratio: number
  onConfirm: (ids: string[], target?: string) => void
  onSkip: () => void
  onRetry: () => void
  onFinish: () => void
}

// El diálogo no importa `Button` ni `ProgressBar` de `src/components/ui/`: las guías también los
// cargan, y un módulo que comparten la página y este trozo diferido deja de fundirse en el trozo
// de entrada (Turbopack), lo que suma unos 250 B gzip a cada guía, al borde de los 155 KB. Pinta
// la misma barra (las clases `progress` de ui.css) y botones con sus tokens en import-dialog.css.
function Bar({ value, label }: { value: number; label: string }) {
  const pct = Math.min(Math.max(Math.round(value), 0), 100)
  return (
    <div className="imp__bar">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="progress"
      >
        <span className="progress__fill" style={{ '--ratio': pct / 100 } as CSSProperties} />
      </div>
      <span className="imp__pct" aria-hidden="true">
        {pct}%
      </span>
    </div>
  )
}

function Action(props: {
  ghost?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="imp__btn hit-target"
      data-variant={props.ghost ? 'ghost' : 'primary'}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  )
}

/** El aviso tras «No importar». Es un popover para ir en la capa superior, como el diálogo. */
export function ImportToast({ text }: { text: string }) {
  const toast = useRef<HTMLParagraphElement>(null)
  // Sincroniza con la API de popover del navegador: lo abre en la capa superior al montar.
  useEffect(() => {
    const element = toast.current
    if (element?.showPopover && !element.matches(':popover-open')) element.showPopover()
  }, [])
  return (
    <p ref={toast} className="imp__toast" role="status" popover="manual">
      {text}
    </p>
  )
}

/**
 * El diálogo de importar (DESIGN.md, First sign-in import dialog): elegir, subir y listo. Es un
 * <dialog> nativo que se abre modal; mientras sube no se puede cerrar con Escape.
 */
export function ImportDialog(props: ImportDialogProps) {
  const { rows, phase } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const [chosen, setChosen] = useState(() => rows.map((row) => row.id))
  const targets = props.targets ?? []
  const [chosenTarget, setPicked] = useState(() => props.target ?? targets[0]?.id)
  // Si el elegido sale de la lista (dejó de guardar), vuelve el que marque quien abre.
  const picked = targets.some((target) => target.id === chosenTarget)
    ? chosenTarget
    : (props.target ?? targets[0]?.id)

  // Sincroniza con el <dialog> nativo del navegador: se abre modal al montar y se cierra al salir.
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="imp"
      aria-labelledby="imp-title"
      onCancel={(event) => {
        // Subiendo no se puede dejar a medias; al elegir, Escape es «No importar».
        event.preventDefault()
        if (phase === 'choose') props.onSkip()
        else if (phase !== 'uploading') props.onFinish()
      }}
    >
      {phase === 'choose' && (
        <div className="imp__step" key="choose">
          <h2 className="imp__title" id="imp-title">
            {s.title}
          </h2>
          <p>{s.lead}</p>
          <div role="group" aria-label={s.rows} className="imp__rows">
            {rows.map((row) => (
              <div className="imp__row" key={row.id}>
                <input
                  type="checkbox"
                  className="checkbox"
                  aria-label={row.label}
                  checked={chosen.includes(row.id)}
                  onChange={(event) =>
                    setChosen((now) =>
                      event.target.checked ? [...now, row.id] : now.filter((id) => id !== row.id),
                    )
                  }
                />
                <span className="imp__art" aria-hidden="true">
                  {row.egg ? (
                    // eslint-disable-next-line @next/next/no-img-element -- el huevo ya en WebP, como en el menú
                    <img src={row.egg} width={36} height={36} alt="" decoding="async" />
                  ) : (
                    row.label.charAt(0)
                  )}
                </span>
                <span className="imp__name">
                  {row.label}
                  {row.pct !== undefined && <Bar value={row.pct} label={row.label} />}
                </span>
              </div>
            ))}
          </div>
          {props.legacy && <p>{s.legacy}</p>}
          {props.notice && <p role="status">{props.notice}</p>}
          {targets.length > 1 ? (
            <div role="radiogroup" aria-label={s.targets} className="imp__targets">
              <p className="imp__label" aria-hidden="true">
                {s.targets}
              </p>
              {targets.map((target) => (
                <label className="imp__target hit-target" key={target.id}>
                  <input
                    type="radio"
                    name="imp-target"
                    value={target.id}
                    checked={picked === target.id}
                    onChange={() => setPicked(target.id)}
                  />
                  <span title={target.name}>{target.name}</span>
                </label>
              ))}
            </div>
          ) : (
            <p>{s.saveTo(props.profileName)}</p>
          )}
          <p>{s.undoHint}</p>
          <p>{s.promise}</p>
          <div className="imp__act">
            <Action ghost onClick={props.onSkip}>
              {s.skip}
            </Action>
            <Action disabled={chosen.length === 0} onClick={() => props.onConfirm(chosen, picked)}>
              {s.confirm}
            </Action>
          </div>
        </div>
      )}
      {phase === 'uploading' && (
        <div className="imp__step" key="uploading" role="status">
          <h2 className="imp__title" id="imp-title">
            {s.uploading}
          </h2>
          <Bar value={props.ratio * 100} label={s.uploadingLabel} />
          <div className="imp__act" />
        </div>
      )}
      {phase === 'done' && (
        <div className="imp__step" key="done">
          <span className="imp__tick" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h2 className="imp__title" id="imp-title">
            {s.done}
          </h2>
          <div className="imp__act">
            <Action onClick={props.onFinish}>{s.next}</Action>
          </div>
        </div>
      )}
      {(phase === 'failed' || phase === 'full' || phase === 'session' || phase === 'read-only') && (
        <div className="imp__step" key="failed" role="alert">
          <h2 className="imp__title" id="imp-title">
            {phase === 'full' ? s.full : s.failed}
          </h2>
          {phase === 'read-only' && props.notice && <p>{props.notice}</p>}
          <p>
            {phase === 'session'
              ? s.session
              : phase === 'read-only'
                ? s.readOnlyText
                : phase === 'full'
                  ? s.fullText
                  : s.failedText}
          </p>
          <div className="imp__act">
            <Action ghost onClick={props.onFinish}>
              {s.next}
            </Action>
            {(phase === 'failed' || phase === 'full') && (
              <Action onClick={props.onRetry}>{s.retry}</Action>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}

/**
 * La pregunta de «Cerrar sesión» cuando se dejó progreso fuera de la cuenta (DESIGN.md, First
 * sign-in import dialog). Escape es «Cancelar»: nada cambia.
 */
export function SignOutDialog({ onChoose }: { onChoose: (choice: SignOutChoice) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  // Sincroniza con el <dialog> nativo del navegador: se abre modal al montar y se cierra al salir.
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="imp"
      aria-labelledby="imp-signout-title"
      onCancel={(event) => {
        event.preventDefault()
        onChoose('cancel')
      }}
    >
      <div className="imp__step">
        <h2 className="imp__title" id="imp-signout-title">
          {s.signOutTitle}
        </h2>
        <p>{s.signOutText}</p>
        <div className="imp__act">
          <Action ghost onClick={() => onChoose('cancel')}>
            {s.signOutCancel}
          </Action>
          <Action ghost onClick={() => onChoose('discard')}>
            {s.signOutDiscard}
          </Action>
          <Action onClick={() => onChoose('import')}>{s.signOutImport}</Action>
        </div>
      </div>
    </dialog>
  )
}
