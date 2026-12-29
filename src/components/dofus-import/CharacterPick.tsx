'use client'

import { useState } from 'react'

import { CharacterHead, type Character } from '@/components/members/personaje/CharacterForm'
import { personajeStrings } from '@/components/members/personaje/personaje-strings'
import { useLastUsed } from '@/components/members/room/use-last-used'

import { choicesFor } from './character-choices'
import { importStrings } from './import-strings'

const s = importStrings.character

/**
 * A qué personaje va lo importado. Con uno solo no hay nada que elegir: se dice cuál es. Con más de
 * los que caben en un grupo salen los últimos usados y un buscador para los demás.
 */
export function CharacterPick({
  characters,
  selected,
  legendId,
  onPick,
}: {
  characters: Character[]
  selected: string
  legendId?: string
  onPick: (id: string) => void
}) {
  const { activeId, recent } = useLastUsed()
  const [query, setQuery] = useState('')
  const [only] = characters
  if (characters.length === 1 && only) {
    return (
      <p className="imp-who imp-who--one">
        {s.one}
        <CharacterName character={only} />
      </p>
    )
  }
  const { shown, total } = choicesFor(characters, { picked: selected, activeId, recent, query })
  const searchable = characters.length > shown.length || query !== ''
  return (
    <fieldset className="imp-who">
      <legend className="imp-who__legend" id={legendId}>
        {s.legend}
      </legend>
      {searchable && (
        <label className="imp-who__search">
          <span className="sr-only">{personajeStrings.search}</span>
          <input
            type="search"
            className="mb-input"
            placeholder={personajeStrings.searchHint}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      {shown.length > 0 && (
        <div className="imp-who__list">
          {shown.map((character) => (
            <label className="imp-who__option" key={character.id}>
              <input
                type="radio"
                name="imp-character"
                value={character.id}
                checked={character.id === selected}
                onChange={() => onPick(character.id)}
              />
              <CharacterHead breedId={character.breedId} gender={character.gender} />
              <span className="imp-who__text">
                <b>{character.name}</b>
                {character.server && <span>{character.server}</span>}
              </span>
            </label>
          ))}
        </div>
      )}
      {searchable && (
        <p className="imp-who__note" role="status">
          {shown.length === 0
            ? personajeStrings.notFound
            : total > shown.length && s.some(shown.length, total)}
        </p>
      )}
    </fieldset>
  )
}

/** Su cara y su nombre, juntos aunque el nombre ocupe varias líneas. */
export const CharacterName = ({ character }: { character: Character }) => (
  <span className="imp-who__one">
    <CharacterHead breedId={character.breedId} gender={character.gender} />
    <b>{character.name}</b>
  </span>
)
