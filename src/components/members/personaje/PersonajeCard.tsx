'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { personajeStrings as s } from './personaje-strings'

export type PersonajeProfile = { id: string; name: string; isDefault: boolean }

type Failure = keyof typeof s.errors

/** El código de error con el que el servidor rechazó la petición (PROG-9). */
function failureOf(status: number, body: unknown): Failure {
  if (status === 401) return 'unauthorized'
  if (status === 429) return 'rate_limited'
  const code = (body as { error?: unknown } | null)?.error
  if (code === 'invalid_name' || code === 'profile_limit') return code
  return 'generic'
}

/**
 * Guarda el nombre: PATCH al personaje que ya existe o POST si el miembro aún no tiene uno.
 * Devuelve el personaje que dejó el servidor, o el motivo del rechazo.
 */
async function saveName(
  profile: PersonajeProfile | null,
  name: string,
): Promise<{ profile: PersonajeProfile } | { failure: Failure }> {
  try {
    const response = await fetch(profile ? `/api/personajes/${profile.id}` : '/api/personajes', {
      method: profile ? 'PATCH' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name }),
      cache: 'no-store',
    })
    const body: unknown = await response.json().catch(() => null)
    if (!response.ok) return { failure: failureOf(response.status, body) }
    return { profile: (body as { profile: PersonajeProfile }).profile }
  } catch {
    return { failure: 'generic' }
  }
}

/**
 * La tarjeta del personaje de /cuenta/personaje: el nombre, que se cambia ahí mismo. Sin
 * personaje (no debería pasar: el alta crea uno) pide el nombre y lo crea.
 */
export function PersonajeCard({ initial }: { initial: PersonajeProfile | null }) {
  const [profile, setProfile] = useState(initial)
  const [editing, setEditing] = useState(initial === null)
  const [draft, setDraft] = useState(initial?.name ?? '')
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [saved, setSaved] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const renameRef = useRef<HTMLButtonElement>(null)
  // Solo se mueve el foco tras una acción del miembro, no al pintar la página.
  const moveFocus = useRef<'input' | 'rename' | null>(null)
  const inputId = useId()
  const errorId = useId()
  const hintId = useId()

  // Sincroniza con el DOM: pasa el foco al campo o al botón al cambiar de modo.
  useEffect(() => {
    if (moveFocus.current === 'input') {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    if (moveFocus.current === 'rename') renameRef.current?.focus()
    moveFocus.current = null
  }, [editing])

  function startEditing() {
    setDraft(profile?.name ?? '')
    setFailure(null)
    setSaved(false)
    moveFocus.current = 'input'
    setEditing(true)
  }

  function cancel() {
    setFailure(null)
    moveFocus.current = 'rename'
    setEditing(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = draft.trim()
    if (name === profile?.name) return cancel()
    setPending(true)
    setFailure(null)
    const result = await saveName(profile, name)
    setPending(false)
    if ('failure' in result) {
      setFailure(result.failure)
      inputRef.current?.focus()
      return
    }
    setProfile(result.profile)
    setSaved(true)
    moveFocus.current = 'rename'
    setEditing(false)
  }

  return (
    <div className="mb-card mb-pj">
      <div className="mb-pj__top">
        <span className="mb-pj__avatar" aria-hidden="true">
          {(profile?.name ?? '?').trim().slice(0, 1).toLocaleUpperCase('es')}
        </span>
        {editing ? (
          <form className="mb-form mb-pj__form" onSubmit={submit} noValidate>
            <div className="mb-field">
              <label className="mb-label" htmlFor={inputId}>
                {profile ? s.nameLabel : s.createTitle}
              </label>
              <input
                ref={inputRef}
                id={inputId}
                className="mb-input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                required
                disabled={pending}
                aria-invalid={failure ? true : undefined}
                aria-describedby={failure ? `${hintId} ${errorId}` : hintId}
              />
              <p className="mb-field__hint" id={hintId}>
                {s.nameHint}
              </p>
              {failure && (
                <p className="mb-field__error" id={errorId} role="alert">
                  {s.errors[failure]}
                </p>
              )}
            </div>
            <div className="mb-pj__actions">
              <button type="submit" className="mb-btn mb-btn--primary" disabled={pending}>
                {pending ? s.saving : profile ? s.save : s.create}
              </button>
              {profile && (
                <button
                  type="button"
                  className="mb-btn mb-btn--ghost"
                  onClick={cancel}
                  disabled={pending}
                >
                  {s.cancel}
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="mb-pj__view">
            <h3 className="mb-pj__name">{profile?.name}</h3>
            <button
              ref={renameRef}
              type="button"
              className="mb-btn mb-btn--secondary"
              onClick={startEditing}
            >
              {s.rename}
            </button>
          </div>
        )}
      </div>
      <p className="mb-pj__saved" role="status">
        {saved && !editing ? s.saved : ''}
      </p>
    </div>
  )
}
