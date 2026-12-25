import type { ReactNode } from 'react'

import { BOARD_PATH } from '@/components/board/board-url'
import { Stroke } from '@/components/board/icons'
import { boardPageStrings } from '@/components/board/page-strings'
import { ENTRAR, withNext } from '@/components/members/entrar/links'
import { GiftLine } from '@/components/members/premium/GiftLine'
import { pageSection } from '@/components/site/nav'
import { StaticImg } from '@/components/site/StaticImg'
import { tradesPageStrings } from '@/components/trades/page-strings'
import { TRADES_PATH } from '@/components/trades/trades-url'
import { Card } from '@/components/ui/Card'

import { BoardSample } from './BoardSample'
import { communityStrings as s } from './strings'
import { TradesSample } from './TradesSample'

import '@/components/members/members.css'
import '@/components/board/board.css'
import '@/components/board/board-page.css'
import '@/components/trades/trades.css'
import './landing.css'

// /tablero y /intercambios para quien no tiene cuenta (AU-32; DESIGN.md, Community landings): qué es cada
// página, un ejemplo que se puede tocar y qué se puede hacer. No recibe ni lee nada de nadie: todo lo
// que enseña está escrito en esta carpeta (tests/unit/community-landing.test.tsx).

const CHECK = 'M5 12.5l4.5 4.5L19 7.5'
const STAR =
  'M12 3.5l2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.9l-5.25 2.8 1-5.85L3.5 9.7l5.9-.9L12 3.5z'

const PAGES = {
  board: {
    title: boardPageStrings.title,
    lead: boardPageStrings.lead,
    art: '/img/game/tablero.webp',
    href: BOARD_PATH,
  },
  trades: {
    title: tradesPageStrings.title,
    lead: tradesPageStrings.lead,
    art: '/img/game/piedras-de-alma/gigantesca.webp',
    href: TRADES_PATH,
  },
} as const

const Actions = ({ next }: { next: string }) => (
  <p className="cm-acts">
    <a className="mb-btn mb-btn--primary" href={withNext(ENTRAR.signUp, next)}>
      {s.signUp}
    </a>
    <a className="mb-btn mb-btn--secondary" href={withNext(ENTRAR.signIn, next)}>
      {s.signIn}
    </a>
  </p>
)

const Can = ({ items, icon }: { items: readonly string[]; icon: string }) => (
  <ul role="list">
    {items.map((item) => (
      <li key={item}>
        <Stroke d={icon} />
        {item}
      </li>
    ))}
  </ul>
)

type LandingProps = {
  /** La otra página está encendida: se nombra al final. */
  other: boolean
  /** El regalo de Navidad sigue abierto (src/lib/members/gift.ts): hoy una cuenta nueva trae Premium. */
  gift: boolean
}

function Landing({
  which,
  other,
  gift,
  children,
}: LandingProps & { which: keyof typeof PAGES; children: ReactNode }) {
  const { title, lead, art, href } = PAGES[which]
  const text = s[which]
  const more = PAGES[which === 'board' ? 'trades' : 'board']
  return (
    <main id="contenido" className="cm-page" {...pageSection('comunidad')}>
      <header className="cm-hero">
        <StaticImg src={art} width={64} height={64} />
        <h1>{title}</h1>
        <p>{lead}</p>
        <Actions next={href} />
      </header>
      {children}
      <section aria-labelledby="cm-how">
        <h2 id="cm-how" className="cm-h">
          {s.how}
        </h2>
        <ol className="cm-steps">
          {text.steps.map(([name, what]) => (
            <li key={name}>
              <h3>{name}</h3>
              <p>{what}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="cm-can">
        <h2 id="cm-can" className="cm-h">
          {s.can}
        </h2>
        <div className="cm-plans">
          <Card className="cm-plan">
            <h3>{s.free}</h3>
            <Can items={text.free} icon={CHECK} />
          </Card>
          <Card className="cm-plan cm-plan--premium">
            <h3>{s.premium}</h3>
            <Can items={text.premium} icon={STAR} />
            {gift && <GiftLine where="premium" />}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
            <a className="cm-link" href="/premium">
              {s.seePremium}
            </a>
          </Card>
        </div>
      </section>
      <section className="cm-end" aria-labelledby="cm-end">
        <div>
          <h2 id="cm-end" className="cm-h">
            {text.end[0]}
          </h2>
          <p>{text.end[1]}</p>
        </div>
        <Actions next={href} />
      </section>
      {other && (
        <p className="cm-other">
          {text.other}{' '}
          <a className="cm-link" href={more.href}>
            {more.title}
          </a>
        </p>
      )}
    </main>
  )
}

export const BoardLanding = (props: LandingProps) => (
  <Landing which="board" {...props}>
    <BoardSample />
  </Landing>
)

export const TradesLanding = (props: LandingProps) => (
  <Landing which="trades" {...props}>
    <TradesSample />
  </Landing>
)
