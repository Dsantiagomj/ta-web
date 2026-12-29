import type { CSSProperties } from 'react'

import { homeStrings } from '@/components/home/strings'
import { zaapArt } from '@/components/home/scene-art'

import { StaticImg } from '../StaticImg'
import { siteShellStrings } from '../strings'
import type { HandCard } from './cards'
import { handScript } from './hand-script'

const windows = homeStrings.deal.window

/** Lo que llevan las dos cartas sin un objeto del juego: la guía y la lista de misiones. */
const CardWindow = ({ of }: { of: 'overlay' | 'import' }) => (
  <span className="hand__window">
    <strong>{windows[of].title}</strong>
    <i />
    <i />
    {of === 'overlay' && <em>{windows.overlay.travel}</em>}
  </span>
)

/**
 * La mano de cartas del pie (docs/agents/design/shell.md, Footer): una por cada sitio de la web,
 * ante el zaap de Astrub. Al señalar una, el zaap abre su paisaje (hand-script.ts). Sin
 * JavaScript las cartas ya están en su sitio y son enlaces.
 */
export function Hand({ id, cards }: { id: string; cards: HandCard[] }) {
  if (!cards.length) return null
  return (
    <>
      {/* suppressHydrationWarning: el script le pone sus data-* antes de que React llegue. Sin la
          revisión de maquetación: las cartas se tapan en abanico y la mesa tapa su pie. */}
      <div className="hand" suppressHydrationWarning data-layout-lint-ignore="">
        <div className="hand__sky" aria-hidden="true">
          <StaticImg
            className="hand__map"
            src={zaapArt.src}
            srcSet={zaapArt.srcSet}
            sizes="(min-width: 64rem) 135vw, 1440px"
            width={zaapArt.width}
            height={zaapArt.height}
            alt=""
            loading="lazy"
            fetchPriority="low"
            suppressHydrationWarning
          />
          <i className="hand__light" />
          {/* Los dos paisajes que se turnan: el script les pone la imagen. */}
          {[0, 1].map((each) => (
            // eslint-disable-next-line @next/next/no-img-element -- sin imagen hasta que se señala una carta
            <img key={each} className="hand__trip" alt="" sizes="100vw" suppressHydrationWarning />
          ))}
        </div>
        <h2 id={id}>{siteShellStrings.footer.title}</h2>
        <nav aria-labelledby={id}>
          <ul className="hand__cards" role="list" style={{ '--n': cards.length } as CSSProperties}>
            {cards.map(({ href, name, text, art, thing, window, land }, i) => (
              <li
                key={href}
                className="hand__card"
                style={{ '--i': i, '--d': i - (cards.length - 1) / 2 } as CSSProperties}
              >
                <a href={href} data-land={land.src} data-land-set={land.srcSet}>
                  <span className="hand__face">
                    <span className="hand__art" aria-hidden="true">
                      <StaticImg
                        className="hand__place"
                        src={art.src}
                        width={art.width}
                        height={art.height}
                        alt=""
                        loading="lazy"
                      />
                      {thing && (
                        <StaticImg
                          className="hand__thing"
                          src={thing.src}
                          width={thing.size}
                          height={thing.size}
                          alt=""
                          loading="lazy"
                        />
                      )}
                      {window && <CardWindow of={window} />}
                    </span>
                    <b>{name}</b> <small>{text}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <script dangerouslySetInnerHTML={{ __html: handScript }} />
    </>
  )
}
