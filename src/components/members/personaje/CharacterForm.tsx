'use client'

import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

import { BREEDS, breedById, breedImage, type Gender } from '@/lib/members/breeds'
import { announceAccountChange } from '@/lib/members/client/avatar-api'
import { SERVERS } from '@/lib/members/servers'
import { apiFetch } from '@/lib/site/api-fetch'

import { StaticImg } from '@/components/site/StaticImg'
import { ScriptForm, SubmitButton, useTypedBefore } from '@/components/ui/ScriptForm'

import { personajeStrings as s } from './personaje-strings'

export type Character = {
  id: string
  name: string
  isDefault: boolean
  breedId: number | null
  gender: Gender | null
  server: string | null
}

export type CharacterDraft = {
  name: string
  server: string
  gender: Gender
  breedId: number | null
}

type Failure = keyof typeof s.errors
type Field = 'name' | 'server' | 'breed'

const FIELD_OF: Partial<Record<Failure, Field>> = {
  invalid_name: 'name',
  missing_server: 'server',
  invalid_server: 'server',
  missing_breed: 'breed',
  invalid_breed: 'breed',
}

const SERVER_CODES = new Set<string>([
  'invalid_name',
  'missing_server',
  'invalid_server',
  'invalid_gender',
  'invalid_breed',
  'profile_limit',
  'premium_profile_limit',
  'profile_read_only',
])

/** El borrador del formulario a partir del personaje guardado (o uno vacío, de hombre). */
export function draftOf(character: Character | null): CharacterDraft {
  return {
    name: character?.name ?? '',
    server: character?.server ?? '',
    gender: character?.gender ?? 'm',
    breedId: character?.breedId ?? null,
  }
}

/** Lo que falta antes de mandar nada: nombre, servidor y clase (S2, S3). */
function missing(draft: CharacterDraft): Failure | null {
  if (draft.name.trim() === '') return 'invalid_name'
  if (draft.server === '') return 'missing_server'
  if (draft.breedId === null) return 'missing_breed'
  return null
}

/** El código con el que el servidor rechazó la petición. */
function failureOf(status: number, body: unknown): Failure {
  if (status === 401) return 'unauthorized'
  if (status === 429) return 'rate_limited'
  const code = (body as { error?: unknown } | null)?.error
  return typeof code === 'string' && SERVER_CODES.has(code) ? (code as Failure) : 'generic'
}

/**
 * Guarda el personaje: PATCH al que ya existe (también el provisional sin clase) o POST si el
 * miembro aún no tiene ninguno. Devuelve el que dejó el servidor, o el motivo del rechazo.
 */
async function saveCharacter(
  existing: Character | null,
  draft: CharacterDraft,
): Promise<{ character: Character } | { failure: Failure }> {
  const { ok, status, data } = await apiFetch<{ profile: Character }>(
    existing ? `/api/personajes/${existing.id}` : '/api/personajes',
    {
      method: existing ? 'PATCH' : 'POST',
      json: {
        name: draft.name.trim(),
        server: draft.server,
        gender: draft.gender,
        breedId: draft.breedId,
      },
    },
  )
  if (ok && data) return { character: data.profile }
  return { failure: failureOf(status, data) }
}

/** Lo que dicen los campos de la página; el mismo `draft` si no cambia nada. */
function draftIn(form: HTMLFormElement, draft: CharacterDraft): CharacterDraft {
  const picked = (kind: string) =>
    form.querySelector<HTMLInputElement>(`input[name$="-${kind}"]:checked`)?.value
  const breed = picked('breed')
  const now: CharacterDraft = {
    name: form.querySelector<HTMLInputElement>('input[id$="-name"]')?.value ?? draft.name,
    server: form.querySelector('select')?.value ?? draft.server,
    gender: picked('gender') === 'f' ? 'f' : 'm',
    breedId: breed === undefined ? null : Number(breed),
  }
  const keys = Object.keys(now) as (keyof CharacterDraft)[]
  return keys.every((key) => now[key] === draft[key]) ? draft : now
}

/** La cabeza de la clase y el sexo en su aro; sin clase, un «?». */
export function CharacterHead({
  breedId,
  gender,
  size = 'lg',
}: {
  breedId: number | null
  gender: Gender | null
  size?: 'md' | 'lg'
}) {
  const breed = breedById(breedId)
  return (
    <span className={`mb-face mb-face--${size}`} data-empty={breed ? undefined : ''}>
      {breed && (
        <StaticImg
          key={`${breed.slug}-${gender ?? 'm'}`}
          src={breedImage(breed, gender)}
          alt={breed.name}
          width={64}
          height={64}
        />
      )}
    </span>
  )
}

/** Los dos símbolos del sexo, como en el selector del juego. */
function GenderIcon({ gender }: { gender: Gender }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {gender === 'm' ? (
          <>
            <circle cx="10" cy="14" r="6" />
            <path d="M14.5 9.5 20 4M14.5 4H20v5.5" />
          </>
        ) : (
          <>
            <circle cx="12" cy="9" r="6" />
            <path d="M12 15v7M8.5 18.5h7" />
          </>
        )}
      </g>
    </svg>
  )
}

/**
 * El formulario del personaje (S1-S4): nombre, servidor, sexo y clase, con un solo botón para
 * guardar. Lo usan la tarjeta de /cuenta/personaje y la primera vez. `onDraft` recibe cada
 * cambio (la vista previa de la primera vez lo pinta en vivo).
 */
export function CharacterForm({
  initial,
  creating,
  onSaved,
  onCancel,
  onDraft,
  secondary,
}: {
  initial: Character | null
  /** Si el botón dice «Crear personaje» en vez de «Guardar». */
  creating: boolean
  onSaved: (character: Character) => void
  onCancel?: () => void
  onDraft?: (draft: CharacterDraft) => void
  /** Una acción más junto al botón (el «Más tarde» de la primera vez). */
  secondary?: ReactNode
}) {
  const [draft, setDraft] = useState(() => draftOf(initial))
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const serverRef = useRef<HTMLSelectElement>(null)
  const breedsRef = useRef<HTMLFieldSetElement>(null)
  const id = useId()
  const field = failure ? FIELD_OF[failure] : undefined

  function change(next: Partial<CharacterDraft>) {
    const merged = { ...draft, ...next }
    setDraft(merged)
    onDraft?.(merged)
    if (failure) setFailure(null)
  }

  const form = useTypedBefore<CharacterDraft, HTMLFormElement>(
    draft,
    (now) => draftIn(now, draft),
    change,
  )

  function focusField(target: Field | undefined) {
    if (target === 'name') nameRef.current?.focus()
    if (target === 'server') serverRef.current?.focus()
    if (target === 'breed') {
      const radios = breedsRef.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]')
      radios?.[0]?.focus()
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const local = missing(draft)
    if (local) {
      setFailure(local)
      focusField(FIELD_OF[local])
      return
    }
    setPending(true)
    setFailure(null)
    const result = await saveCharacter(initial, draft)
    if ('failure' in result) {
      // Los campos siguen deshabilitados hasta que React pinte: sin flushSync, focus() no hace nada.
      flushSync(() => {
        setPending(false)
        setFailure(result.failure)
      })
      focusField(FIELD_OF[result.failure])
      return
    }
    setPending(false)
    // El menú de la cabecera enseña el personaje (o «Crea tu personaje»): que lo vuelva a pedir.
    announceAccountChange()
    onSaved(result.character)
  }

  const errorOf = (target: Field) =>
    field === target && failure ? (
      <p className="mb-field__error" id={`${id}-${target}-error`} role="alert">
        {s.errors[failure]}
      </p>
    ) : null
  const describedBy = (target: Field, hint?: string) =>
    [hint, field === target ? `${id}-${target}-error` : undefined].filter(Boolean).join(' ') ||
    undefined

  return (
    <ScriptForm ref={form} className="mb-form mb-char-form" onSubmit={submit} noValidate>
      <div className="mb-field mb-char-form__half">
        <label className="mb-label" htmlFor={`${id}-name`}>
          {s.nameLabel}
        </label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          className="mb-input"
          value={draft.name}
          onChange={(event) => change({ name: event.target.value })}
          placeholder={s.namePlaceholder}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          required
          disabled={pending}
          aria-invalid={field === 'name' ? true : undefined}
          aria-describedby={describedBy('name', `${id}-name-hint`)}
        />
        <p className="mb-field__hint" id={`${id}-name-hint`}>
          {s.nameHint}
        </p>
        {errorOf('name')}
      </div>

      <div className="mb-field mb-char-form__half">
        <label className="mb-label" htmlFor={`${id}-server`}>
          {s.serverLabel}
        </label>
        <select
          ref={serverRef}
          id={`${id}-server`}
          className="mb-input mb-select"
          value={draft.server}
          onChange={(event) => change({ server: event.target.value })}
          required
          disabled={pending}
          aria-invalid={field === 'server' ? true : undefined}
          aria-describedby={describedBy('server')}
        >
          <option value="" disabled>
            {s.serverPlaceholder}
          </option>
          {/* Un servidor que ya no está en la lista se conserva para no perderlo al guardar. */}
          {draft.server !== '' && !(SERVERS as readonly string[]).includes(draft.server) && (
            <option value={draft.server}>{draft.server}</option>
          )}
          {SERVERS.map((server) => (
            <option key={server} value={server}>
              {server}
            </option>
          ))}
        </select>
        {errorOf('server')}
      </div>

      <fieldset className="mb-field mb-fieldset">
        <legend className="mb-label">{s.genderLegend}</legend>
        <div className="mb-sex">
          {(['m', 'f'] as const).map((gender) => (
            <label key={gender} className="mb-sex__option" title={s.genders[gender]}>
              <input
                type="radio"
                name={`${id}-gender`}
                value={gender}
                checked={draft.gender === gender}
                onChange={() => change({ gender })}
                disabled={pending}
                aria-label={s.genders[gender]}
              />
              <GenderIcon gender={gender} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset
        ref={breedsRef}
        className="mb-field mb-fieldset"
        aria-describedby={describedBy('breed')}
      >
        <legend className="mb-label">{s.breedLegend}</legend>
        <div className="mb-breeds">
          {BREEDS.map((breed) => (
            <label key={breed.id} className="mb-breed">
              <input
                type="radio"
                name={`${id}-breed`}
                value={breed.id}
                checked={draft.breedId === breed.id}
                onChange={() => change({ breedId: breed.id })}
                disabled={pending}
              />
              <StaticImg
                src={breedImage(breed, draft.gender)}
                width={48}
                height={48}
                loading="lazy"
              />
              <span>{breed.name}</span>
            </label>
          ))}
        </div>
        {errorOf('breed')}
      </fieldset>

      {failure && !field && (
        <p className="mb-field__error" role="alert">
          {s.errors[failure]}
        </p>
      )}

      <div className="mb-char-form__actions">
        <SubmitButton className="mb-btn mb-btn--primary" disabled={pending}>
          {pending ? (creating ? s.creating : s.saving) : creating ? s.create : s.save}
        </SubmitButton>
        {onCancel && (
          <button
            type="button"
            className="mb-btn mb-btn--ghost"
            onClick={onCancel}
            disabled={pending}
          >
            {s.cancel}
          </button>
        )}
        {secondary}
      </div>
    </ScriptForm>
  )
}
