import { useId } from 'react'

import { parseLevel } from '@/lib/board/limits'
import { SERVERS } from '@/lib/members/servers'

import { DOWN, Stroke } from './icons'
import { boardStrings as s } from './strings'
import type { BoardCharacter } from './types'
import { chosenOf, lacksServer, levelOf, type Who, type WhoError } from './who'

/**
 * Con quién se publica o se responde: el personaje si hay varios, su nivel, que sale puesto cuando ya
 * se dijo, y el servidor si es uno antiguo que no lo tiene. Lo que está mal en el nivel se dice aquí, al
 * escribirlo; lo demás, en el formulario.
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
  const level = levelOf(character, who)
  const badLevel = level ? !parseLevel(Number(level)) : error?.field === 'level'
  const wrong = (bad: boolean, by: string) =>
    bad ? { 'aria-invalid': true, 'aria-describedby': by } : {}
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
            <Stroke d={DOWN} />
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
          value={level}
          onChange={(event) => {
            const typed = event.target.value.trim()
            if (/^\d*$/.test(typed)) onChange({ level: typed })
          }}
          {...wrong(badLevel, `${id}-e`)}
        />
        {badLevel && (
          <p className="tb-err" id={`${id}-e`} role="alert">
            {s.who.errors.level}
          </p>
        )}
      </div>
      {lacksServer(character) && (
        <div className="tb-field">
          <label htmlFor={`${id}-s`}>{s.who.server}</label>
          <span className="tb-sel">
            <select
              id={`${id}-s`}
              value={who.server ?? ''}
              onChange={(event) => onChange({ server: event.target.value })}
              {...wrong(error?.field === 'server', errorId)}
            >
              <option value="" disabled>
                {s.who.pickServer}
              </option>
              {SERVERS.map((server) => (
                <option key={server}>{server}</option>
              ))}
            </select>
            <Stroke d={DOWN} />
          </span>
        </div>
      )}
    </>
  )
}

/** Un enlace normal, como en Gate.tsx. */
const CLASS_HREF = '/cuenta/personaje'

/** Sin ninguna clase no se escribe en el tablero: a dónde ir a elegirla. */
export const NoCharacter = () => (
  <div className="tb-note">
    <p>{s.who.none}</p>
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
    <a className="tb-btn" href={CLASS_HREF}>
      {s.who.pickClass}
    </a>
  </div>
)
