'use client'

// Las notas en los pasos (PREM-12; DESIGN.md, Quest notes). La guía es ISR y no sabe quién la
// lee: solo deja `data-step` en cada paso y un hueco `[data-notes]` oculto bajo la cabecera.
// Esta isla la monta el menú de la cuenta (`AccountButton`), que solo existe con sesión, así que
// quien no ha entrado nunca baja este módulo. Pide las notas del personaje activo y pinta un
// hueco al final de cada paso (con el lápiz junto a su texto) y otro para la guía: bajo la
// cabecera si ya tiene nota, y si no, «Dejar una nota para la próxima vez» en la tarjeta del final
// (`[data-notes-add]`). Sin Premium no hay nada aquí: el único mensaje es el del final de la guía.
// Con el Premium terminado, las notas se leen con un candado y no se cambian.
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  GUIDE_NOTE_KEY,
  NOTE_MAX,
  type NotesReply,
  guideSlot,
  isStepKey,
  noteLength,
  parseNotesReply,
} from './logic'
import { notesStrings as s } from './strings'
import './notes.css'

type SaveResult = 'ok' | 'failed' | 'full'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

const PenIcon = () => (
  <Icon>
    <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z" />
    <path d="M14 8l2.5 2.5" />
  </Icon>
)

const LockIcon = () => (
  <Icon>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </Icon>
)

/** El personaje activo, como lo tiene el menú de la cuenta; sin él, el principal de la cuenta. */
export interface NotesCharacter {
  id: string
  name: string
}

export function NotesIsland({
  guideId,
  mount,
  character,
}: {
  guideId: number
  mount: HTMLElement
  character?: NotesCharacter
}) {
  const profile = character?.id
  // La respuesta va con el personaje que la pidió: al cambiar, la del anterior deja de valer.
  const [loaded, setLoaded] = useState<{ profile?: string; reply: NotesReply | null } | null>(null)
  const reply = loaded && loaded.profile === profile ? loaded.reply : null
  // Un hueco por paso con clave estable; se cuelgan al final del paso en el efecto de abajo.
  const [slots] = useState(() =>
    [...document.querySelectorAll<HTMLElement>('li[data-step]')]
      .map((li) => ({ li, key: li.dataset.step }))
      .filter((step): step is { li: HTMLElement; key: string } => isStepKey(step.key))
      .map(({ li, key }) => {
        const el = document.createElement('div')
        el.className = 'nt'
        return { li, key, el }
      }),
  )

  // Sincroniza con el DOM de la guía: cuelga los huecos al final de sus pasos y los quita al salir.
  useEffect(() => {
    for (const slot of slots) slot.li.append(slot.el)
    return () => {
      for (const slot of slots) slot.el.remove()
    }
  }, [slots])

  // Las notas del personaje activo: al cambiar de personaje, las suyas.
  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams({ guide: String(guideId) })
    if (profile) query.set('profile', profile)
    fetch(`/api/notas?${query}`, { cache: 'no-store', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((value: unknown) => setLoaded({ profile, reply: parseNotesReply(value) }))
      .catch(() => {
        // Sin red o con la sesión caducada, la guía se queda como la ve todo el mundo.
      })
    return () => controller.abort()
  }, [guideId, profile])

  const guideText = reply?.notes[GUIDE_NOTE_KEY]
  const slot = reply ? guideSlot(reply) : null
  // Sin nota, el botón va en la tarjeta del final (si la página la tiene); con nota, bajo la cabecera.
  const endSlot = document.querySelector<HTMLElement>('[data-notes-add]')
  const guideNote = slot === 'note' && (reply?.canWrite || !!guideText)
  const guideShown = guideNote && (!!guideText || !endSlot)
  const endShown = guideNote && !guideText && !!endSlot

  // El hueco de la guía llega oculto: se abre solo cuando tiene algo que enseñar.
  useEffect(() => {
    mount.toggleAttribute('hidden', !guideShown)
    return () => {
      mount.toggleAttribute('hidden', true)
    }
  }, [mount, guideShown])

  // El hueco del final de la tarjeta llega oculto: se abre solo con el botón dentro.
  useEffect(() => {
    endSlot?.toggleAttribute('hidden', !endShown)
    return () => {
      endSlot?.toggleAttribute('hidden', true)
    }
  }, [endSlot, endShown])

  if (!reply) return null

  const save = async (step: string, text: string): Promise<SaveResult> => {
    try {
      const response = await fetch('/api/notas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        // Recargar o cerrar la página justo después de «Guardar» no corta la petición.
        keepalive: true,
        body: JSON.stringify({ guide: guideId, step, text, ...(profile && { profile }) }),
      })
      if (response.status === 413) return 'full'
      if (!response.ok) return 'failed'
      const saved = (await response.json()) as { text?: unknown }
      const kept = typeof saved.text === 'string' ? saved.text : text.trim()
      setLoaded((current) => {
        if (!current?.reply || current.profile !== profile) return current
        const notes = { ...current.reply.notes }
        if (kept) notes[step] = kept
        else delete notes[step]
        return { profile, reply: { ...current.reply, notes } }
      })
      return 'ok'
    } catch {
      return 'failed'
    }
  }

  const noteFor = (key: string) => (
    <NoteSlot
      key={`${profile ?? ''}:${key}`}
      stepKey={key}
      text={reply.notes[key]}
      canWrite={reply.canWrite}
      who={character?.name}
      onSave={(text) => save(key, text)}
    />
  )

  return (
    <>
      {guideShown && createPortal(<div className="nt">{noteFor(GUIDE_NOTE_KEY)}</div>, mount)}
      {endShown && createPortal(noteFor(GUIDE_NOTE_KEY), endSlot)}
      {slots.map((step) => createPortal(noteFor(step.key), step.el, step.key))}
    </>
  )
}

function NoteSlot({
  stepKey,
  text,
  canWrite,
  who,
  onSave,
}: {
  stepKey: string
  text: string | undefined
  canWrite: boolean
  who: string | undefined
  onSave: (text: string) => Promise<SaveResult>
}) {
  const isGuide = stepKey === GUIDE_NOTE_KEY
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  const area = useRef<HTMLTextAreaElement>(null)
  // El botón que recibe el foco al salir de la edición o al borrar: «Añadir nota» o «Editar».
  const back = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)

  // Mueve el foco: al abrir, al final del texto; al cerrar o borrar, al botón que queda.
  useEffect(() => {
    if (editing) {
      const field = area.current
      field?.focus()
      field?.setSelectionRange(field.value.length, field.value.length)
    } else if (refocus.current) {
      refocus.current = false
      back.current?.focus()
    }
  }, [editing, text])

  const where = isGuide ? s.yoursGuide : s.yours
  const heading = (
    <>
      <PenIcon />
      <span>
        {where}
        {who && (
          <>
            {' · '}
            <b>{who}</b>
          </>
        )}
      </span>
    </>
  )

  const close = () => {
    refocus.current = true
    setEditing(false)
    setError(null)
  }

  const commit = async (value: string) => {
    setBusy(true)
    setError(null)
    const result = await onSave(value)
    setBusy(false)
    if (result === 'ok') close()
    else setError(result === 'full' ? s.full : s.failed)
  }

  if (editing) {
    const used = noteLength(draft)
    const over = used > NOTE_MAX
    return (
      <div className="nt__card">
        <label className="nt__h" htmlFor={`${id}-t`}>
          {heading}
        </label>
        <textarea
          id={`${id}-t`}
          ref={area}
          value={draft}
          maxLength={NOTE_MAX + 50}
          aria-describedby={`${id}-c ${id}-h`}
          aria-invalid={over || undefined}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              close()
            }
          }}
        />
        <div className="nt__foot">
          <p className="nt__hint" id={`${id}-h`}>
            {s.hint}
          </p>
          <span
            className="nt__count"
            id={`${id}-c`}
            aria-live="polite"
            data-over={over || undefined}
          >
            {s.count(used, NOTE_MAX)}
          </span>
          <span className="nt__btns">
            <button type="button" className="nt__cancel" onClick={close}>
              {s.cancel}
            </button>
            <button
              type="button"
              className="nt__save"
              disabled={over || busy}
              onClick={() => void commit(draft)}
            >
              {s.save}
            </button>
          </span>
        </div>
        {error && (
          <p className="nt__err" role="alert">
            {error}
          </p>
        )}
      </div>
    )
  }

  if (text) {
    const readOnly = !canWrite && (
      <span className="nt__ro">
        <button type="button" className="hit-target" aria-label={s.readOnlyLabel}>
          <LockIcon />
        </button>
        <span className="nt__tip" aria-hidden="true">
          {s.readOnly}
        </span>
      </span>
    )
    const acts = canWrite && (
      <div className="nt__acts">
        <button
          type="button"
          className="hit-target"
          ref={back}
          onClick={() => {
            setDraft(text)
            setEditing(true)
          }}
        >
          {s.edit}
        </button>
        <button
          type="button"
          className="nt__del hit-target"
          disabled={busy}
          onClick={() => {
            refocus.current = true
            void commit('')
          }}
        >
          {s.remove}
        </button>
      </div>
    )
    const failure = error && (
      <p className="nt__err" role="alert">
        {error}
      </p>
    )
    // La nota de un paso, una línea fina bajo su texto (propuesta D); la de la guía, la tarjeta.
    if (!isGuide) {
      return (
        <div className="nt__line">
          <p className="nt__h">{heading}</p>
          <span className="nt__ln-i" aria-hidden="true">
            <PenIcon />
          </span>
          <p className="nt__txt">{text}</p>
          {readOnly}
          {acts}
          {failure}
        </div>
      )
    }
    return (
      <div className="nt__card">
        <p className="nt__h">
          {heading}
          {readOnly}
        </p>
        <p className="nt__txt">{text}</p>
        {acts}
        {failure}
      </div>
    )
  }

  if (!canWrite) return null
  // El paso: un lápiz tranquilo junto a su texto (nada de píldora). La guía: «Dejar una nota…».
  if (!isGuide) {
    return (
      <button
        type="button"
        className="nt__pen hit-target"
        ref={back}
        aria-label={s.add}
        title={s.add}
        onClick={() => {
          setDraft('')
          setEditing(true)
        }}
      >
        <PenIcon />
      </button>
    )
  }
  return (
    <button
      type="button"
      className="nt__add hit-target"
      ref={back}
      onClick={() => {
        setDraft('')
        setEditing(true)
      }}
    >
      <PenIcon />
      {s.addGuide}
    </button>
  )
}
