import type { ReactNode } from 'react'

import { boardHref } from '@/components/board/board-url'
import { CheckIcon } from '@/components/game/icons'
import {
  heroMage,
  landscape,
  npc,
  placeArt,
  temple,
  type Npc,
  type SceneArt,
} from '@/components/home/scene-art'
import { tradesHref } from '@/components/trades/trades-url'
import type { MemberSummary } from '@/lib/members/summary'

import { PremiumLock } from '../premium/PremiumLock'
import { CutArt } from '../room/CutArt'
import { resumenStrings as s } from './resumen-strings'
import {
  boardRows,
  groupRows,
  guideRows,
  pendingRows,
  tradeRows,
  type MoreLink,
  type PendingRow,
  type SummaryRow,
} from './rows'
import './resumen.css'

/** De dónde llega cada carta, y quién la trae si su personaje no tiene cuerpo. */
const FROM: Record<PendingRow['from'], { place: SceneArt; npc?: Npc }> = {
  board: { place: placeArt('nidas'), npc: 'nidas' },
  trades: { place: placeArt('otomai'), npc: 'otomai' },
  guides: { place: temple },
}

function Letter({ row }: { row: PendingRow }) {
  const { place, npc: other } = FROM[row.from]
  // Las guías las cambia Torrente-Arcano, que también va de cuerpo entero.
  const person = row.from === 'guides' ? heroMage.src : row.figure
  return (
    <li className="rs-letter">
      <CutArt place={place} sizes="16rem" person={person} npc={other && npc(other).src} />
      <div className="rs-letter__text">
        <b>{row.title}</b>
        <span>{row.detail}</span>
        <a className="mb-btn mb-btn--primary mb-btn--sm" href={row.href}>
          {row.action}
          <span className="sr-only">: {row.title}</span>
        </a>
      </div>
    </li>
  )
}

function Pending({ rows, more }: { rows: PendingRow[]; more: MoreLink[] }) {
  const [done, when] = s.pending.none
  return (
    <section className="mb-part" aria-labelledby="resumen-pendiente">
      <h2 className="mb-h2" id="resumen-pendiente">
        {s.pending.title}
      </h2>
      {rows.length === 0 ? (
        <p className="rs-none">
          <CheckIcon />
          <span>
            <b>{done}</b> {when}
          </span>
        </p>
      ) : (
        // Con cartas, el tofu llega a la sala (room.css).
        <ul className="rs-letters" data-letters="">
          {rows.map((row) => (
            <Letter key={`${row.from}-${row.id}`} row={row} />
          ))}
        </ul>
      )}
      {more.length > 0 && (
        <p className="rs-more">
          {more.map(({ label, href }) => (
            <a key={href} className="mb-part__all" href={href}>
              {label}
            </a>
          ))}
        </p>
      )}
    </section>
  )
}

/** Un sitio de la Torre: su paisaje a un lado y lo tuyo al otro. */
function Place({
  id,
  title,
  art: [place, who],
  all,
  rows,
  none: [text, start],
  startAt,
  lock,
  locked,
}: {
  id: string
  title: string
  art: [place: SceneArt, who: Npc]
  /** El enlace a su página, solo con algo que ver en ella. */
  all: MoreLink
  rows: SummaryRow[]
  none: readonly [text: string, start: string]
  startAt: string
  /** El candado que va debajo de lo suyo. */
  lock?: ReactNode
  /** El que va en lugar de lo suyo: sin Premium no hay nada que enseñar. */
  locked?: ReactNode
}) {
  const filled = !locked && rows.length > 0
  return (
    <section className="rs-place" aria-labelledby={`resumen-${id}`}>
      <CutArt place={place} sizes="(min-width: 60rem) 20rem, 18rem" npc={npc(who).src} />
      <div className="rs-place__text">
        <div className="mb-part__head">
          <h3 id={`resumen-${id}`}>{title}</h3>
          {filled && (
            <a className="mb-part__all" href={all.href}>
              {all.label}
            </a>
          )}
        </div>
        {locked ??
          (filled ? (
            <>
              <ul className="rs-rows">
                {rows.map((row) => (
                  <li key={row.id}>
                    <a href={row.href}>{row.title}</a>
                    <span>{row.detail}</span>
                  </li>
                ))}
              </ul>
              {lock}
            </>
          ) : (
            <div className="rs-empty">
              <p>{text}</p>
              <a className="mb-btn mb-btn--secondary mb-btn--sm" href={startAt}>
                {start}
              </a>
            </div>
          ))}
      </div>
    </section>
  )
}

/** «Resumen» (DESIGN.md, `/cuenta`): lo que espera al miembro, por dónde va y lo último de cada parte. */
export function Resumen({
  summary,
  premium,
  profiles,
  now,
  children,
}: {
  summary: MemberSummary
  premium: boolean
  /** Los personajes de la cuenta, por su id. */
  profiles: readonly string[]
  now: number
  /** Las aventuras del personaje con el que juega. */
  children?: ReactNode
}) {
  const { board, trades } = summary
  return (
    <div className="rs">
      <Pending {...pendingRows(summary, now)} />
      {children}
      <section className="mb-part" aria-labelledby="resumen-tuyo">
        <h2 className="mb-h2" id="resumen-tuyo">
          {s.yours}
        </h2>
        <div className="rs-places">
          {board && (
            <Place
              id="tablero"
              title={s.board.title}
              art={[placeArt('nidas'), 'nidas']}
              all={{ label: s.board.all, href: boardHref({}) }}
              rows={boardRows(board.posts, new Set(profiles), now)}
              none={s.board.none}
              startAt={boardHref({})}
              lock={!premium && <PremiumLock>{s.board.lock}</PremiumLock>}
            />
          )}
          {trades && (
            <Place
              id="intercambios"
              title={s.trades.title}
              art={[placeArt('otomai'), 'otomai']}
              all={{ label: s.trades.all, href: tradesHref({ tab: 'mine' }) }}
              rows={tradeRows(trades.trades)}
              none={s.trades.none}
              startAt={tradesHref({})}
            />
          )}
          <Place
            id="grupos"
            title={s.groups.title}
            art={[landscape('pandala'), 'pandarin']}
            all={{ label: s.groups.all, href: '/checklists' }}
            rows={groupRows(summary.groups)}
            none={s.groups.none}
            startAt="/checklists"
            lock={!premium && <PremiumLock>{s.groups.lock}</PremiumLock>}
          />
          <Place
            id="guias"
            title={s.guides.title}
            art={[landscape('astrub'), 'fallanster']}
            all={{ label: s.guides.all, href: '/guardadas' }}
            rows={guideRows(summary.guides)}
            none={s.guides.none}
            startAt="/guias-dofus"
            locked={premium ? undefined : <PremiumLock>{s.guides.lock}</PremiumLock>}
          />
        </div>
      </section>
    </div>
  )
}
