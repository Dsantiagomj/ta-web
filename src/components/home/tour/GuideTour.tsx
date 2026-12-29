import type { CSSProperties } from 'react'

import { GAME_ICONS, type GameIconFile, TORRE_AVATAR } from '@/components/game/game-icons'
import { PinIcon } from '@/components/game/icons'
import { section } from '@/components/site/nav'
import { StaticImg } from '@/components/site/StaticImg'
import { Amount } from '@/components/ui/Amount'
import { formatCoordinates } from '@/lib/guides/coordinates'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

import { GoLink } from '../GoLink'
import { guideShot, landscape, npc, REWARDS } from '../scene-art'
import { SceneImg } from '../SceneImg'
import { homeStrings } from '../strings'

const s = homeStrings.tour

/** El número de un punto sobre su parte de la guía: decorativo y nunca encima del texto. */
const Mark = ({ n, className = '' }: { n: number; className?: string }) => (
  <span className={className ? `spec__mark ${className}` : 'spec__mark'} aria-hidden="true">
    {n}
  </span>
)

/** Un icono del juego en su casilla, a 28px como mucho y nunca más grande que su archivo. */
const Well = ({ icon, alt = '' }: { icon: GameIconFile; alt?: string }) => {
  const size = Math.min(28, icon.size)
  return (
    <span className="iw">
      <StaticImg src={icon.src} width={size} height={size} alt={alt} loading="lazy" />
    </span>
  )
}

/**
 * «Una guía para cada misión» (docs/agents/design/home.md): cuatro puntos y, al lado, la guía de
 * «El receptáculo de los Dofus» en pequeño, con los mismos números sobre cada parte. En el
 * computador se queda clavada y la bajada enciende cada parte con su punto; el ratón, el foco o un
 * clic mandan sobre ella (tour-ui.ts). En el celular cada punto va bajo su parte. Sin JavaScript,
 * los números los emparejan. El título, la entradilla, los puntos y el enlace son de «Portada e
 * índices»; la guía de muestra es un dibujo de la de verdad y sigue aquí.
 */
export function GuideTour({
  texts = indexTextDefaults.home.tour,
}: {
  texts?: IndexTexts['home']['tour']
}) {
  const steps = [texts.step1, texts.step2, texts.step3, texts.step4]
  const tag = (n: number) => (
    <span className="spec__tag" aria-hidden="true">
      {steps[n - 1]!.title}
    </span>
  )
  const note = (n: number) => (
    <div className="spec__note" data-note={n}>
      <span className="tour__n" aria-hidden="true">
        {n}
      </span>
      <p>
        <b>{steps[n - 1]!.title}</b> {steps[n - 1]!.text}
      </p>
    </div>
  )
  const giver = npc('fallanster')
  const shot = guideShot('receptaculo')
  return (
    <section className="home-sec tour-sec" aria-labelledby="h-tour" data-home="tour">
      <div className="home-wrap tour">
        <div className="tour__txt">
          <h2 id="h-tour" className="home-h2 rv">
            {texts.title}
          </h2>
          <p className="tour__lead rv">
            {texts.lead} <span className="when-mouse">{s.hint}</span>
          </p>
          <ol className="tour__steps" role="list">
            {steps.map((step, i) => (
              <li key={`step${i + 1}`}>
                <button type="button" className="tour__step" data-tour-step={i + 1}>
                  <span className="tour__n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="tour__x">
                    <b>{step.title}</b>
                    <span>{step.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <GoLink className="rv" href={section('misiones').href}>
            {texts.more}
          </GoLink>
        </div>

        <div className="tour__land" aria-hidden="true">
          <SceneImg art={landscape('astrub')} sizes="60vw" />
        </div>
        <figure className="spec" aria-labelledby="spec-cap">
          <figcaption id="spec-cap" className="sr-only">
            {s.caption}
          </figcaption>
          <div className="spec__page">
            <p className="spec__toast" aria-hidden="true">
              {s.copied}
            </p>
            <div className="spec__head" data-part="1">
              {tag(1)}
              <Mark n={1} className="spec__mark--corner" />
              <picture className="spec__giver">
                <source media="(max-width: 35.99rem)" srcSet={npc('fallanster-izquierda').src} />
                <StaticImg
                  src={giver.src}
                  width={giver.width}
                  height={giver.height}
                  loading="lazy"
                />
              </picture>
              <p className="spec__t">{s.guide}</p>
              <p className="spec__meta">
                {s.meta[0]}
                <strong>{s.meta[1]}</strong>
              </p>
              <div className="spec__facts">
                <div>
                  <p className="spec__h">{s.prerequisites}</p>
                  <p className="irow">
                    <Well icon={GAME_ICONS.quest} />
                    {s.prerequisite}
                  </p>
                </div>
                <div>
                  <p className="spec__h">{s.needs}</p>
                  <p className="irow">
                    <Well icon={GAME_ICONS.combat} />
                    <span>
                      <b>2 ×</b> {s.fight}
                    </span>
                  </p>
                </div>
                <div className="spec__rew">
                  <p className="spec__h">{s.rewards}</p>
                  <p className="irow">
                    <Well icon={GAME_ICONS.xp} />
                    <span>
                      <b>
                        <Amount value={46_080} />
                      </b>
                      {s.xp[0]}
                      <b>
                        <Amount value={82_053} />
                      </b>
                      {s.xp[1]}
                    </span>
                  </p>
                  <p className="irow">
                    <Well icon={GAME_ICONS.kamas} />
                    <span>
                      <b>
                        <Amount value={1776} />
                      </b>
                      {s.kamas}
                    </span>
                  </p>
                  <p className="irow">
                    <span className="spec__items">
                      {REWARDS.map((art, i) => (
                        <span key={art.src} className="iw" style={{ '--i': i } as CSSProperties}>
                          <SceneImg art={art} />
                        </span>
                      ))}
                    </span>
                    <span>
                      <b>{REWARDS.length}</b>
                      {s.items}
                    </span>
                  </p>
                </div>
              </div>
            </div>
            {note(1)}
            <div className="spec__step">
              <span className="spec__n" aria-hidden="true">
                1
              </span>
              <div className="spec__body">
                <p>
                  {s.step[0]}
                  <strong>{s.step[1]}</strong>{' '}
                  <span className="spec__pin" data-part="2">
                    {tag(2)}
                    {/* El chip de coordenadas dibujado, sin copiar: es una vista previa, y así la
                        portada no carga game.css, que bloquearía su primer pintado. */}
                    <span className="spec__coord">
                      <PinIcon className="spec__pin-icon" />
                      {formatCoordinates({ x: 4, y: -19 })}
                    </span>
                    <Mark n={2} className="spec__mark--inline" />
                  </span>
                  {s.step[2]}
                </p>
                {note(2)}
                <div className="spec__shot" data-part="3">
                  {tag(3)}
                  <Mark n={3} />
                  <picture>
                    <StaticImg
                      src={shot.src}
                      srcSet={shot.srcSet}
                      sizes="(min-width: 64rem) 45rem, calc(100vw - 5rem)"
                      width={shot.width}
                      height={shot.height}
                      alt={s.shot}
                      loading="lazy"
                    />
                  </picture>
                </div>
              </div>
            </div>
            {note(3)}
            <div className="spec__torre" data-part="4">
              {tag(4)}
              <Mark n={4} />
              <span className="spec__face">
                <StaticImg src={TORRE_AVATAR.src} width={48} height={48} loading="lazy" />
              </span>
              <div className="spec__bubble">
                <p className="spec__bt">{s.tipsTitle}</p>
                <p>
                  {s.tips[0]}
                  <strong>{s.tips[1]}</strong>
                  {s.tips[2]}
                </p>
              </div>
            </div>
          </div>
          {note(4)}
        </figure>
      </div>
    </section>
  )
}
