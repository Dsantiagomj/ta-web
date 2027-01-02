'use client'

import { useState, useSyncExternalStore, type FormEvent } from 'react'
import { createPortal } from 'react-dom'

import { StaticImg } from '@/components/site/StaticImg'
import { apiFetch } from '@/lib/site/api-fetch'
import { buttonClass, ButtonLink } from '@/components/ui/Button'
import { ScriptForm, SubmitButton, useTypedBefore } from '@/components/ui/ScriptForm'

import { fold } from '@/lib/text/fold'
import { characterFigure } from '@/lib/site/character-head'

import { grupoStrings as s } from './grupo-strings'
import { SEAT_ID } from './seat'

export type JoinCharacter = { id: string; name: string; detail: string; head: string | null }

type ErrorKey = keyof typeof s.errors

/** Los errores que el servidor ya sabe pintar como estado de la página: se recarga. */
const REDRAW = new Set(['expired', 'full', 'paused', 'member', 'not_found'])

/** Desde cuántos personajes se puede buscar: menos se ven de un vistazo. */
const FIND_FROM = 7

const never = () => () => {}
const findSeat = () => document.getElementById(SEAT_ID)

/** El elegido entra en su sitio de la isla (GroupScene), que pintó el servidor. */
function Seated({ head }: { head: string | null }) {
  const seat = useSyncExternalStore(never, findSeat, () => null)
  const figure = characterFigure(head)
  return seat && figure && createPortal(<StaticImg key={figure} src={figure} />, seat)
}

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
  const [query, setQuery] = useState('')
  const words = fold(query).split(/\s+/)
  const isShown = ({ name, detail }: JoinCharacter) => {
    const text = fold(`${name} ${detail}`)
    return words.every((word) => text.includes(word))
  }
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
      <Seated head={characters.find(({ id }) => id === picked)?.head ?? null} />
      <fieldset className="gp-join__set">
        <legend className="gp-q">{s.open.question}</legend>
        {characters.length >= FIND_FROM && (
          <label className="gp-find">
            <span className="sr-only">{s.open.find}</span>
            <input
              type="search"
              placeholder={s.open.findHint}
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              // Enter aquí no entra al grupo.
              onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
            />
          </label>
        )}
        <div ref={options} className="gp-chars" role="radiogroup">
          {characters.map((character) => (
            <label key={character.id} className="gp-opt" hidden={!isShown(character)}>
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
        {!characters.some(isShown) && (
          <p className="gp-note" role="status">
            {s.open.notFound}
          </p>
        )}
      </fieldset>
      <p className="gp-note">{s.open.note}</p>
      {error && (
        <p className="gp-error" role="alert">
          {s.errors[error]}
        </p>
      )}
      <div className="side__go">
        <SubmitButton
          className={buttonClass({})}
          data-variant="primary"
          disabled={sending || !picked}
        >
          {sending ? s.open.joining : s.open.join}
        </SubmitButton>
        <ButtonLink variant="ghost" href={checklistHref}>
          {s.open.notNow}
        </ButtonLink>
      </div>
    </ScriptForm>
  )
}
