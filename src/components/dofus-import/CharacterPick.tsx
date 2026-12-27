import { CharacterHead, type Character } from '@/components/members/personaje/CharacterForm'

import { importStrings } from './import-strings'

const s = importStrings.character

/** A qué personaje va lo importado. Con uno solo no hay nada que elegir: se dice cuál es. */
export function CharacterPick({
  characters,
  selected,
  disabled,
  onPick,
}: {
  characters: Character[]
  selected: string
  disabled: boolean
  onPick: (id: string) => void
}) {
  const [only] = characters
  if (characters.length === 1 && only) {
    return (
      <p className="imp-who imp-who--one">
        {s.one}
        <span className="imp-who__one">
          <CharacterHead breedId={only.breedId} gender={only.gender} size="md" />
          <b>{only.name}</b>
        </span>
      </p>
    )
  }
  return (
    <fieldset className="imp-who" disabled={disabled}>
      <legend className="imp-h">{s.legend}</legend>
      <div className="imp-who__list">
        {characters.map((character) => (
          <label className="imp-who__option" key={character.id}>
            <input
              type="radio"
              name="imp-character"
              value={character.id}
              checked={character.id === selected}
              onChange={() => onPick(character.id)}
            />
            <CharacterHead breedId={character.breedId} gender={character.gender} size="md" />
            <span className="imp-who__text">
              <b>{character.name}</b>
              {character.server && <span>{character.server}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
