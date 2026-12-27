import { importHref } from '@/lib/members/client/character'

import { CharacterHead, type Character } from './CharacterForm'
import { WelcomeTorre } from './WelcomeTorre'
import { personajeStrings } from './personaje-strings'

const s = personajeStrings.offer

/** Después del primer personaje, con Premium: traer sus misiones de Dofus ahora o más tarde. */
export function ImportOffer({ character, next }: { character: Character; next: string }) {
  return (
    <main id="contenido" className="mb-frame mb-welcome">
      <header className="mb-welcome__intro">
        <WelcomeTorre />
        <div className="mb-head">
          <p className="mb-eyebrow">{s.eyebrow}</p>
          <h1 className="mb-title">{s.title}</h1>
          <p className="mb-lead">{s.lead(character.name)}</p>
        </div>
      </header>
      <div className="mb-editor">
        <div className="mb-editor__preview" aria-hidden="true">
          <CharacterHead breedId={character.breedId} gender={character.gender} />
          <strong className="mb-editor__name">{character.name}</strong>
          {character.server && <span className="mb-editor__server">{character.server}</span>}
        </div>
        <div className="mb-editor__form mb-offer">
          <div className="mb-offer__act">
            {/* Cargas enteras, como las del formulario. */}
            <a className="mb-btn mb-btn--primary" href={importHref(character.id, next)}>
              {s.go}
            </a>
            <a className="mb-btn mb-btn--ghost" href={next}>
              {s.later}
            </a>
          </div>
          <p className="mb-copy">{s.whenever}</p>
        </div>
      </div>
    </main>
  )
}
