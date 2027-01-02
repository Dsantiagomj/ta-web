import type { CSSProperties, ReactNode } from 'react'

import { cardArt, heroLoop, heroMage, temple, templePhone } from '../scene-art'
import { homeStrings } from '../strings'

const s = homeStrings.deal

export type Card = keyof typeof s.cards

/** Adónde baja cada carta y el objeto del juego que lleva; las dos sin objeto llevan una ventana. */
const CARDS: Record<Card, { href: string; thing?: string }> = {
  lineup: { href: '#h-cl', thing: '/img/game/dofus/dofus-silvestre.webp' },
  planner: { href: '#t-planner', thing: '/img/game/dofus/dofus-de-los-hielos.webp' },
  games: { href: '#t-games', thing: '/img/juegos/ficha.webp' },
  board: { href: '#t-board', thing: '/img/game/tablero.webp' },
  overlay: { href: '#t-overlay' },
  trades: { href: '#t-trades', thing: '/img/game/piedras-de-alma/gigantesca.webp' },
  import: { href: '#t-import' },
  world: { href: '#h-world', thing: '/img/game/mision.webp' },
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

/** Cuántas cartas van en cada fila del móvil, según las que hay en este entorno. */
const ROWS = [[], [1], [2], [3], [2, 2], [3, 2], [3, 3], [2, 3, 2], [3, 2, 3]]

/** El sitio de cada carta en el móvil: su fila y lo que se aparta del centro, en columnas. */
export function phonePlaces(count: number): { row: number; col: number }[] {
  return ROWS[count].flatMap((size, row) =>
    Array.from({ length: size }, (_, i) => ({ row, col: i - (size - 1) / 2 })),
  )
}

/** Lo que se ve en las dos cartas que no tienen un objeto del juego: la guía y la lista de misiones. */
const Window = ({ of }: { of: 'overlay' | 'import' }) => (
  <span className={`deal__window is-${of}`}>
    <b>{s.window[of].title}</b>
    <i />
    <i />
    <i />
    {of === 'overlay' && <em>{s.window.overlay.travel}</em>}
  </span>
)

const Picture = ({ card }: { card: Card }): ReactNode => {
  const { thing } = CARDS[card]
  if (!thing) return <Window of={card as 'overlay' | 'import'} />
  // eslint-disable-next-line @next/next/no-img-element -- icono estático ya en WebP
  return <img className="deal__thing" src={thing} width={128} height={128} alt="" loading="lazy" />
}

const Arrow = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M8 2.5v11M3.5 9 8 13.5 12.5 9"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const STAGE_ID = 'escenario'

/**
 * El escenario del hero (docs/agents/design/home.md): el hipermago en el Templo Celeste abre un
 * abanico de cartas, una por cada cosa de la portada, y al bajar las reparte sobre la mesa. Cada
 * una es un enlace a su sección. Todo el movimiento es CSS (deal.css): sin JavaScript, sin
 * animaciones ligadas al scroll o con movimiento reducido, las cartas ya están repartidas.
 */
export function Deal({ cards }: { cards: readonly Card[] }) {
  const places = phonePlaces(cards.length)
  const rows = ROWS[cards.length].length
  return (
    <>
      {/* La primera pintura espera a que el escenario esté leído. Sin esto, Chrome pintaba solo la
          cabecera y el templo (el LCP) llegaba en una segunda pintura, más de 100 ms después. */}
      <link rel="expect" href={`#${STAGE_ID}`} blocking="render" />
      {/* Sin la revisión de maquetación: las cartas se tapan en abanico y el mago pisa la mesa. */}
      <div
        id={STAGE_ID}
        className="deal"
        style={{ '--n': cards.length, '--rows': rows } as CSSProperties}
        data-layout-lint-ignore=""
      >
        <div className="deal__sky" aria-hidden="true">
          {/* La imagen principal. En el móvil, la suya: con liso lo que queda fuera de la pantalla. */}
          <picture>
            <source media="(max-width: 30rem)" srcSet={templePhone.src} />
            <img
              className="deal__map"
              src={temple.src}
              srcSet={temple.srcSet}
              sizes="(min-width: 64rem) 140vw, 300px"
              width={temple.width}
              height={temple.height}
              alt=""
              fetchPriority="high"
            />
          </picture>
        </div>
        <span className="deal__rune" aria-hidden="true">
          <i />
        </span>
        <span className="deal__glow" aria-hidden="true" />
        {/* Diferido para que no compita con la primera pintura: baja en cuanto hay maqueta. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF */}
        <img
          className="deal__mage"
          src={heroMage.src}
          width={heroMage.width}
          height={heroMage.height}
          alt=""
          loading="lazy"
          {...heroLoop}
        />
        {cards.length > 0 && (
          <nav aria-labelledby="h-deal">
            <h2 id="h-deal" className="deal__title">
              <span>{s.title[0]}</span> <span>{s.title[1]}</span>
            </h2>
            <ul role="list">
              {cards.map((card, i) => (
                <li
                  key={card}
                  className="deal__card"
                  style={
                    {
                      '--i': i,
                      '--d': i - (cards.length - 1) / 2,
                      '--row': places[i].row,
                      '--col': places[i].col,
                    } as CSSProperties
                  }
                >
                  <a href={CARDS[card].href}>
                    <span className="deal__flip">
                      <span className="deal__face">
                        <span className="deal__art" aria-hidden="true">
                          {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF */}
                          <img
                            className="deal__place"
                            src={cardArt(card).src}
                            width={cardArt(card).width}
                            height={cardArt(card).height}
                            alt=""
                            loading="lazy"
                          />
                          <span className="deal__no">{NUMERALS[i]}</span>
                          <Picture card={card} />
                        </span>
                        <b>{s.cards[card].name}</b> <small>{s.cards[card].text}</small>
                      </span>
                      <span className="deal__back is-opening" aria-hidden="true" />
                      <span className="deal__back is-dealing" aria-hidden="true" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      {cards.length > 0 && (
        <>
          <a className="deal__go" href="#cartas">
            {s.go}
            <Arrow />
          </a>
          <i id="cartas" className="deal__at" style={{ '--rows': rows } as CSSProperties} />
        </>
      )}
    </>
  )
}

/**
 * Lo que va debajo del hero, con la vuelta a las cartas: un botón pegado abajo que acompaña desde
 * que el hero queda arriba hasta el pie (deal.css, .deal-dock).
 */
export const DealRest = ({ back, children }: { back: boolean; children: ReactNode }) => (
  <div className="deal-rest">
    {children}
    {back && (
      // Sin la revisión de maquetación: flota encima de las secciones, como el Ko-fi.
      <div className="deal-dock" data-layout-lint-ignore="">
        <a className="deal-back" href="#cartas">
          <Arrow />
          <span className="deal-back__t">{s.back}</span>
        </a>
      </div>
    )}
  </div>
)
