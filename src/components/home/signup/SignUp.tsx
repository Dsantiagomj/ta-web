import type { CSSProperties } from 'react'

import { ENTRAR } from '@/components/members/entrar/links'
import { StaticImg } from '@/components/site/StaticImg'
import { BREEDS, breedImage, type Gender } from '@/lib/members/breeds'

import { GoLink } from '../GoLink'
import { homeStrings } from '../strings'

const s = homeStrings.signUp

/** Las clases en sus dos versiones, alternadas: la segunda vuelta trae la otra. */
const FACES = [0, 1].flatMap((turn) =>
  BREEDS.map((breed, i) => {
    const gender: Gender = (i + turn) % 2 ? 'm' : 'f'
    return { id: `${breed.slug}-${gender}`, breed, gender, src: breedImage(breed, gender) }
  }),
)
const FIRST = FACES.find(({ id }) => id === 'ocra-f')!
/** Las caras de cada fila en el computador: entran en diagonal. */
const ROW = 8

/**
 * «Crea tu personaje» (docs/agents/design/home.md): la cuenta gratis contada con las caras de las
 * clases del juego. Elegir una solo cambia la muestra (signup-ui.ts). Con la sesión iniciada no se
 * ve (.when-out, pieces.css): la página es la misma para todos.
 */
export function SignUp() {
  return (
    <section className="home-sec signup when-out" aria-labelledby="h-signup" data-home="signup">
      <div className="home-wrap signup__in">
        <div>
          <h2 id="h-signup" className="home-h2 rv">
            {s.title}
          </h2>
          <p className="home-lead">{s.lead}</p>
          <p className="signup__you">
            <span className="home-face">
              <StaticImg src={FIRST.src} width={64} height={64} loading="lazy" data-you-face />
            </span>
            <span>
              <b data-you-name>{FIRST.breed.name}</b>
              <small>{s.pick}</small>
            </span>
          </p>
          <div className="home-actions">
            <a className="home-btn" href={ENTRAR.signUp}>
              {s.create}
            </a>
            <GoLink href={ENTRAR.signIn}>{s.have}</GoLink>
          </div>
        </div>
        <div className="signup__grid" role="radiogroup" aria-label={s.group}>
          {FACES.map(({ id, breed, gender, src }, i) => (
            <label key={id} style={{ '--i': (i % ROW) + Math.floor(i / ROW) } as CSSProperties}>
              <input
                type="radio"
                name="portada-clase"
                className="sr-only"
                value={breed.name}
                aria-label={s.face(breed.name, gender)}
                defaultChecked={id === FIRST.id}
              />
              <StaticImg src={src} width={64} height={64} loading="lazy" />
            </label>
          ))}
        </div>
      </div>
    </section>
  )
}
