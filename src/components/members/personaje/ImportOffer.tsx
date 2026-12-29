import { importHref } from '@/lib/members/client/character'
import type { Theme } from '@/lib/theme/theme'

import { WelcomeRoom } from '../welcome/WelcomeRoom'
import type { Character } from './CharacterForm'
import { personajeStrings } from './personaje-strings'

const s = personajeStrings.offer

/** Después del primer personaje, con Premium: traer sus misiones de Dofus ahora o más tarde. */
export function ImportOffer({
  character,
  next,
  theme,
}: {
  character: Character
  next: string
  theme: Theme
}) {
  return (
    <main id="contenido" className="mb-hello">
      <WelcomeRoom theme={theme} premium view="oferta" who={character} />
      <div className="mb-hello__panel">
        <header className="mb-head">
          <p className="mb-eyebrow">{s.eyebrow}</p>
          <h1 className="mb-title">{s.title}</h1>
          <p className="mb-lead">{s.lead(character.name)}</p>
        </header>
        <div className="mb-hello__act">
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
    </main>
  )
}
