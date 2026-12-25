'use client'

import { useState, type FormEvent } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { apiFetch } from '@/lib/site/api-fetch'
import { ScriptForm, SubmitButton, useTypedBefore } from '@/components/ui/ScriptForm'

import { grupoStrings as s } from './grupo-strings'

export type JoinCharacter = { id: string; name: string; detail: string; head: string | null }

type ErrorKey = keyof typeof s.errors

/** Los errores que el servidor ya sabe pintar como estado de la página: se recarga. */
const REDRAW = new Set(['expired', 'full', 'paused', 'member', 'not_found'])

/** El personaje marcado en la página; siempre hay uno. */
const checkedIn = (group: HTMLDivElement) =>
  group.querySelector<HTMLInputElement>('input:checked')?.value ?? ''

/**
 * Entrar al grupo (S5): el personaje con el que entra la cuenta, «Unirme al grupo» y «Ahora no».
 * Con 200 va a la checklist; con un error de estado del enlace (caducó, lleno, en pausa, ya
 * dentro, ya no existe o la sesión terminó) recarga la página, que lo pinta con su tarjeta; con
 * un error del personaje lo dice aquí. Sin librerías: un `fetch` y un `<form>`.
 */
export function JoinForm({
  code,
  checklistHref,
  characters,
}: {
  code: string
  checklistHref: string
  characters: JoinCharacter[]
}) {
  const [picked, setPicked] = useState(characters[0]?.id ?? '')
  const options = useTypedBefore(picked, checkedIn, setPicked)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<ErrorKey | null>(null)

  async function join(event: FormEvent) {
    event.preventDefault()
    if (sending || !picked) return
    setSending(true)
    setError(null)
    const { ok, status, data } = await apiFetch<{ slug?: unknown }>(
      `/api/grupos/invitacion/${encodeURIComponent(code)}`,
      { method: 'POST', json: { profile: picked } },
    )
    if (ok && typeof data?.slug === 'string') {
      // Una carga completa: la checklist lee el grupo nuevo y la cabecera se repinta.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/${data.slug}`)
      return
    }
    const errorCode = typeof data?.error === 'string' ? data.error : ''
    if (status === 401 || REDRAW.has(errorCode)) {
      window.location.reload()
      return
    }
    setError(errorCode in s.errors ? (errorCode as ErrorKey) : 'other')
    setSending(false)
  }

  return (
    <ScriptForm className="gp-join" onSubmit={join}>
      <fieldset className="gp-join__set">
        <legend className="gp-q">{s.open.question}</legend>
        <div ref={options} className="gp-chars" role="radiogroup">
          {characters.map((character) => (
            <label key={character.id} className="gp-opt">
              <input
                type="radio"
                name="profile"
                value={character.id}
                checked={picked === character.id}
                onChange={() => setPicked(character.id)}
              />
              <span className="gp-face gp-face--lg" aria-hidden="true">
                {character.head ? (
                  <StaticImg src={character.head} width={64} height={64} />
                ) : (
                  character.name.slice(0, 1)
                )}
              </span>
              <span className="gp-opt__x">
                <b>{character.name}</b>
                {character.detail && <small>{character.detail}</small>}
              </span>
              <svg
                className="gp-opt__tick"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="gp-note">{s.open.note}</p>
      {error && (
        <p className="gp-error" role="alert">
          {s.errors[error]}
        </p>
      )}
      <div className="gp-acts">
        <SubmitButton className="gp-b gp-b--solid" disabled={sending || !picked}>
          {sending ? s.open.joining : s.open.join}
        </SubmitButton>
        <a className="gp-b gp-b--ghost" href={checklistHref}>
          {s.open.notNow}
        </a>
      </div>
    </ScriptForm>
  )
}
