import { useId } from 'react'

import { SERVERS } from '@/lib/members/servers'

import { boardStrings as s } from './strings'
import type { BoardCharacter } from './types'
import { chosenOf, lacksServer, levelOf, type Who, type WhoError } from './who'

const Down = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="m5.5 9.5 6.5 6.5 6.5-6.5" />
  </svg>
)

/**
 * Con quién se publica o se responde: el personaje si hay varios, su nivel, que sale puesto cuando ya
 * se dijo, y el servidor si es uno antiguo que no lo tiene.
 */
export function WhoFields({
  characters,
  who,
  onChange,
  error,
  errorId,
}: {
  characters: BoardCharacter[]
  who: Who
  onChange: (who: Who) => void
  error: WhoError | null
  errorId: string
}) {
  const id = useId()
  const character = chosenOf(characters, who)
  if (!character) return null
  const wrong = (field: WhoError['field']) =>
    error?.field === field ? { 'aria-invalid': true, 'aria-describedby': errorId } : {}
  return (
    <>
      {characters.length > 1 && (
        <div className="tb-field">
          <label htmlFor={`${id}-c`}>{s.who.character}</label>
          <span className="tb-sel">
            <select
              id={`${id}-c`}
              value={character.id}
              // Su nivel y su servidor son otros.
              onChange={(event) =>
                onChange({ profileId: event.target.value, level: undefined, server: undefined })
              }
            >
              {characters.map((one) => (
                <option key={one.id} value={one.id}>
                  {one.name} · {one.breed}
                </option>
              ))}
            </select>
            <Down />
          </span>
        </div>
      )}
      <div className="tb-field">
        <label htmlFor={`${id}-l`}>{s.who.level}</label>
        <input
          id={`${id}-l`}
          className="tb-input tb-input--n"
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          value={levelOf(character, who)}
          onChange={(event) => onChange({ level: event.target.value })}
          {...wrong('level')}
        />
      </div>
      {lacksServer(character) && (
        <div className="tb-field">
          <label htmlFor={`${id}-s`}>{s.who.server}</label>
          <span className="tb-sel">
            <select
              id={`${id}-s`}
              value={who.server ?? ''}
              onChange={(event) => onChange({ server: event.target.value })}
              {...wrong('server')}
            >
              <option value="" disabled>
                {s.who.pickServer}
              </option>
              {SERVERS.map((server) => (
                <option key={server}>{server}</option>
              ))}
            </select>
            <Down />
          </span>
        </div>
      )}
    </>
  )
}

/** Un enlace normal, como en PostForm.tsx. */
const CLASS_HREF = '/cuenta/personaje'

/** Sin ninguna clase no se escribe en el tablero: a dónde ir a elegirla. */
export const NoCharacter = () => (
  <div className="tb-note">
    <p>{s.who.none}</p>
    <a className="tb-btn" href={CLASS_HREF}>
      {s.who.pickClass}
    </a>
  </div>
)
