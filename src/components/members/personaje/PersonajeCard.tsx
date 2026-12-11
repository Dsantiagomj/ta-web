'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { BREEDS, breedById, breedImage } from '@/lib/members/breeds'

import { StaticImg } from '@/components/site/StaticImg'

import { personajeStrings as s } from './personaje-strings'

export type PersonajeProfile = {
  id: string
  name: string
  isDefault: boolean
  breedId: number | null
}

type Failure = keyof typeof s.errors

/** El código de error con el que el servidor rechazó la petición (PROG-9). */
function failureOf(status: number, body: unknown, generic: Failure): Failure {
  if (status === 401) return 'unauthorized'
  if (status === 429) return 'rate_limited'
  const code = (body as { error?: unknown } | null)?.error
  if (code === 'invalid_name' || code === 'profile_limit' || code === 'invalid_breed') return code
  return generic
}

/**
 * Guarda el nombre o la clase: PATCH al personaje que ya existe o POST si el miembro aún no
 * tiene uno (solo con nombre). Devuelve el personaje que dejó el servidor, o el motivo del
 * rechazo.
 */
async function save(
  profile: PersonajeProfile | null,
  changes: { name: string } | { breedId: number | null },
): Promise<{ profile: PersonajeProfile } | { failure: Failure }> {
  const generic: Failure = 'breedId' in changes ? 'avatar_generic' : 'generic'
  try {
    const response = await fetch(profile ? `/api/personajes/${profile.id}` : '/api/personajes', {
      method: profile ? 'PATCH' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(changes),
      cache: 'no-store',
    })
    const body: unknown = await response.json().catch(() => null)
    if (!response.ok) return { failure: failureOf(response.status, body, generic) }
    return { profile: (body as { profile: PersonajeProfile }).profile }
  } catch {
    return { failure: generic }
  }
}

/**
 * La tarjeta del personaje de /cuenta/personaje: el nombre y el avatar (la cabeza de una clase
 * de DofusDB), que se cambian ahí mismo. Sin personaje (no debería pasar: el alta crea uno)
 * pide el nombre y lo crea.
 */
export function PersonajeCard({ initial }: { initial: PersonajeProfile | null }) {
  const [profile, setProfile] = useState(initial)
  const [editing, setEditing] = useState(initial === null)
  const [draft, setDraft] = useState(initial?.name ?? '')
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [notice, setNotice] = useState('')
  const [picking, setPicking] = useState(false)
  const [choice, setChoice] = useState<number | null>(initial?.breedId ?? null)
  const [avatarFailure, setAvatarFailure] = useState<Failure | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const renameRef = useRef<HTMLButtonElement>(null)
  const avatarRef = useRef<HTMLButtonElement>(null)
  const pickerRef = useRef<HTMLFormElement>(null)
  // Solo se mueve el foco tras una acción del miembro, no al pintar la página.
  const moveFocus = useRef<'input' | 'rename' | 'avatar' | 'picker' | null>(null)
  const inputId = useId()
  const errorId = useId()
  const hintId = useId()
  const breed = breedById(profile?.breedId)

  // Sincroniza con el DOM: pasa el foco al campo, a la clase marcada o al botón al cambiar de modo.
  useEffect(() => {
    if (moveFocus.current === 'input') {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    if (moveFocus.current === 'rename') renameRef.current?.focus()
    if (moveFocus.current === 'avatar') avatarRef.current?.focus()
    if (moveFocus.current === 'picker') {
      const radios = pickerRef.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]')
      const target = [...(radios ?? [])].find((radio) => radio.checked) ?? radios?.[0]
      target?.focus()
    }
    moveFocus.current = null
  }, [editing, picking])

  function startEditing() {
    setDraft(profile?.name ?? '')
    setFailure(null)
    setNotice('')
    setPicking(false)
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
    const result = await save(profile, { name })
    setPending(false)
    if ('failure' in result) {
      setFailure(result.failure)
      inputRef.current?.focus()
      return
    }
    setProfile(result.profile)
    setNotice(s.saved)
    moveFocus.current = 'rename'
    setEditing(false)
  }

  function startPicking() {
    setChoice(profile?.breedId ?? null)
    setAvatarFailure(null)
    setNotice('')
    moveFocus.current = 'picker'
    setPicking(true)
  }

  function cancelPicking() {
    setAvatarFailure(null)
    moveFocus.current = 'avatar'
    setPicking(false)
  }

  async function submitAvatar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (choice === null || choice === profile?.breedId) return cancelPicking()
    setPending(true)
    setAvatarFailure(null)
    const result = await save(profile, { breedId: choice })
    setPending(false)
    if ('failure' in result) {
      setAvatarFailure(result.failure)
      return
    }
    setProfile(result.profile)
    setNotice(s.avatarSaved)
    moveFocus.current = 'avatar'
    setPicking(false)
  }

  return (
    <div className="mb-card mb-pj">
      <div className="mb-pj__top">
        <span className="mb-pj__avatar" aria-hidden={breed ? undefined : true}>
          {breed ? (
            <StaticImg
              src={breedImage(breed)}
              alt={`${s.avatarAlt} ${breed.name}`}
              width={64}
              height={64}
            />
          ) : (
            (profile?.name ?? '?').trim().slice(0, 1).toLocaleUpperCase('es')
          )}
        </span>
        <div className="mb-pj__main">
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
              <div className="mb-pj__actions">
                <button
                  ref={renameRef}
                  type="button"
                  className="mb-btn mb-btn--secondary"
                  onClick={startEditing}
                >
                  {s.rename}
                </button>
                <button
                  ref={avatarRef}
                  type="button"
                  className="mb-btn mb-btn--secondary"
                  onClick={startPicking}
                  aria-expanded={picking}
                >
                  {s.changeAvatar}
                </button>
              </div>
            </div>
          )}
          {/* Siempre montado, para que los lectores de pantalla anuncien el texto al llegar; vacío no ocupa sitio. */}
          <p className="mb-pj__saved" role="status">
            {editing ? '' : notice}
          </p>
        </div>
      </div>
      <form
        ref={pickerRef}
        className="mb-form mb-pj__picker"
        onSubmit={submitAvatar}
        hidden={!picking}
        noValidate
      >
        <fieldset className="mb-pj__breeds" role="radiogroup" aria-describedby={`${hintId}-avatar`}>
          <legend className="mb-label">{s.avatarLegend}</legend>
          <p className="mb-field__hint" id={`${hintId}-avatar`}>
            {s.avatarHint}
          </p>
          <div className="mb-pj__grid">
            {BREEDS.map((option) => (
              <label key={option.id} className="mb-pj__breed">
                <input
                  type="radio"
                  className="mb-pj__breed-input"
                  name={`${inputId}-breed`}
                  value={option.id}
                  checked={choice === option.id}
                  onChange={() => setChoice(option.id)}
                  disabled={pending}
                />
                <span className="mb-pj__breed-art">
                  <StaticImg src={breedImage(option)} width={64} height={64} loading="lazy" />
                </span>
                <span className="mb-pj__breed-name">{option.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {avatarFailure && (
          <p className="mb-field__error" role="alert">
            {s.errors[avatarFailure]}
          </p>
        )}
        <div className="mb-pj__actions">
          <button type="submit" className="mb-btn mb-btn--primary" disabled={pending}>
            {pending ? s.saving : s.save}
          </button>
          <button
            type="button"
            className="mb-btn mb-btn--ghost"
            onClick={cancelPicking}
            disabled={pending}
          >
            {s.cancel}
          </button>
        </div>
      </form>
    </div>
  )
}
