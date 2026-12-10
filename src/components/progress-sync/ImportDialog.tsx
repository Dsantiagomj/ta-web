'use client'

import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { ImportRow } from '@/lib/progress-sync/import'

import './import-dialog.css'
import { importStrings as s } from './import-strings'

export type ImportPhase = 'choose' | 'uploading' | 'done' | 'failed' | 'session'

export interface ImportDialogProps {
  rows: ImportRow[]
  /** Si quedan claves antiguas de checklists sin abrir. */
  legacy: boolean
  profileName: string
  phase: ImportPhase
  /** Cuánto de lo elegido ha confirmado ya el servidor, de 0 a 1. */
  ratio: number
  onConfirm: (ids: string[]) => void
  onSkip: () => void
  onRetry: () => void
  onFinish: () => void
}

/**
 * El diálogo de importar (DESIGN.md, First sign-in import dialog): elegir, subir y listo. Es un
 * <dialog> nativo que se abre modal; mientras sube no se puede cerrar con Escape.
 */
export function ImportDialog(props: ImportDialogProps) {
  const { rows, phase } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const [chosen, setChosen] = useState(() => rows.map((row) => row.id))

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
                  {row.label.charAt(0)}
                </span>
                <span className="imp__name">
                  {row.label}
                  {row.pct !== undefined && (
                    <ProgressBar value={row.pct} max={100} label={row.label} />
                  )}
                </span>
              </div>
            ))}
          </div>
          {props.legacy && <p>{s.legacy}</p>}
          <p>{s.saveTo(props.profileName)}</p>
          <p>{s.promise}</p>
          <div className="imp__act">
            <Button variant="ghost" onClick={props.onSkip}>
              {s.skip}
            </Button>
            <Button disabled={chosen.length === 0} onClick={() => props.onConfirm(chosen)}>
              {s.confirm}
            </Button>
          </div>
        </div>
      )}
      {phase === 'uploading' && (
        <div className="imp__step" key="uploading" role="status">
          <h2 className="imp__title" id="imp-title">
            {s.uploading}
          </h2>
          <ProgressBar value={Math.round(props.ratio * 100)} max={100} label={s.uploadingLabel} />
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
            <Button onClick={props.onFinish}>{s.next}</Button>
          </div>
        </div>
      )}
      {(phase === 'failed' || phase === 'session') && (
        <div className="imp__step" key="failed" role="alert">
          <h2 className="imp__title" id="imp-title">
            {s.failed}
          </h2>
          <p>{phase === 'session' ? s.session : s.failedText}</p>
          <div className="imp__act">
            <Button variant="ghost" onClick={props.onFinish}>
              {s.next}
            </Button>
            {phase === 'failed' && <Button onClick={props.onRetry}>{s.retry}</Button>}
          </div>
        </div>
      )}
    </dialog>
  )
}
