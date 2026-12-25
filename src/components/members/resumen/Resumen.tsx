import type { ReactNode } from 'react'

import { boardHref } from '@/components/board/board-url'
import { imageSrc } from '@/components/board/logic'
import { StaticImg } from '@/components/site/StaticImg'
import { tradesHref } from '@/components/trades/trades-url'
import { Card } from '@/components/ui/Card'
import type { ImageAsset } from '@/components/ui/types'
import type { MemberSummary } from '@/lib/members/summary'

import { PremiumLock } from '../premium/PremiumLock'
import { LineIcon } from '../row-icons'
import { resumenStrings as s } from './resumen-strings'
import {
  boardRows,
  groupRows,
  guideRows,
  pendingRows,
  tradeRows,
  type MoreLink,
  type PendingRow,
  type RowArt,
  type SummaryRow,
} from './rows'

/** Las imágenes del juego de las filas, por lo que nombra cada una. */
export type SummaryArt = {
  targets: ReadonlyMap<string, ImageAsset>
  souls: ReadonlyMap<number, string>
  checklists: ReadonlyMap<string, ImageAsset>
}

const SIZE = 28
const QUEST_ICON = '/img/game/mision.webp'

/** Lo que no tiene imagen propia lleva el icono de las misiones del juego. */
function srcOf(art: RowArt, { targets, souls, checklists }: SummaryArt): string {
  if ('soul' in art) return (art.soul !== null && souls.get(art.soul)) || QUEST_ICON
  const image =
    'target' in art
      ? targets.get(art.target)
      : 'checklist' in art
        ? checklists.get(art.checklist)
        : undefined
  return image ? imageSrc(image, SIZE) : QUEST_ICON
}

type LinesProps = { rows: (SummaryRow | PendingRow)[]; art: SummaryArt; more?: MoreLink[] }

function Lines({ rows, art, more = [] }: LinesProps) {
  return (
    <ul className="mb-lines">
      {rows.map((row) => (
        <li key={`${Object.keys(row.art)[0]}-${row.id}`} className="mb-line">
          <LineIcon>
            <StaticImg src={srcOf(row.art, art)} width={SIZE} height={SIZE} />
          </LineIcon>
          <div className="mb-line__main">
            {'action' in row ? (
              <b>{row.title}</b>
            ) : (
              <a className="rs-link" href={row.href}>
                {row.title}
              </a>
            )}
            <span>{row.detail}</span>
          </div>
          {'action' in row && (
            <div className="mb-line__side">
              <a className="mb-btn mb-btn--primary mb-btn--sm" href={row.href}>
                {row.action}
                <span className="sr-only">: {row.title}</span>
              </a>
            </div>
          )}
        </li>
      ))}
      {more.map(({ label, href }) => (
        <li key={href} className="mb-line">
          <a className="rs-link" href={href}>
            {label}
          </a>
        </li>
      ))}
    </ul>
  )
}

function Block({
  id,
  title,
  all,
  children,
}: {
  id: string
  title: string
  /** El enlace a su página, solo con algo que ver en ella. */
  all?: MoreLink | false
  children: ReactNode
}) {
  return (
    <Card as="section" className="mb-card mb-acc-card rs-block" aria-labelledby={`resumen-${id}`}>
      <div className="rs-head">
        <h2 className="mb-h2" id={`resumen-${id}`}>
          {title}
        </h2>
        {all && (
          <a className="rs-all" href={all.href}>
            {all.label}
          </a>
        )}
      </div>
      {children}
    </Card>
  )
}

function Empty({ says: [text, label], href }: { says: readonly [string, string]; href: string }) {
  return (
    <div className="rs-empty">
      <p>{text}</p>
      <a className="mb-btn mb-btn--secondary mb-btn--sm" href={href}>
        {label}
      </a>
    </div>
  )
}

/** «Resumen» (DESIGN.md, `/cuenta`): lo que espera al miembro y lo último de cada parte. */
export function Resumen({
  summary,
  art,
  premium,
  profiles,
  now,
}: {
  summary: MemberSummary
  art: SummaryArt
  premium: boolean
  /** Los personajes de la cuenta, por su id. */
  profiles: readonly string[]
  now: number
}) {
  const { board, trades } = summary
  const pending = pendingRows(summary, now)
  const posts = board && boardRows(board.posts, new Set(profiles), now)
  const swaps = trades && tradeRows(trades.trades)
  const groups = groupRows(summary.groups)
  const guides = guideRows(summary.guides)
  return (
    <div className="rs">
      <Block id="pendiente" title={s.pending.title}>
        {pending.rows.length > 0 ? (
          <Lines rows={pending.rows} art={art} more={pending.more} />
        ) : (
          <p className="rs-none">{s.pending.none}</p>
        )}
      </Block>
      <div className="rs-grid">
        {posts && (
          <Block
            id="tablero"
            title={s.board.title}
            all={posts.length > 0 && { label: s.board.all, href: boardHref({}) }}
          >
            {posts.length > 0 ? (
              <>
                <Lines rows={posts} art={art} />
                {!premium && <PremiumLock>{s.board.lock}</PremiumLock>}
              </>
            ) : (
              <Empty says={s.board.none} href={boardHref({})} />
            )}
          </Block>
        )}
        {swaps && (
          <Block
            id="intercambios"
            title={s.trades.title}
            all={swaps.length > 0 && { label: s.trades.all, href: tradesHref({ tab: 'mine' }) }}
          >
            {swaps.length > 0 ? (
              <Lines rows={swaps} art={art} />
            ) : (
              <Empty says={s.trades.none} href={tradesHref({})} />
            )}
          </Block>
        )}
        <Block
          id="grupos"
          title={s.groups.title}
          all={groups.length > 0 && { label: s.groups.all, href: '/checklists' }}
        >
          {groups.length > 0 ? (
            <>
              <Lines rows={groups} art={art} />
              {!premium && <PremiumLock>{s.groups.lock}</PremiumLock>}
            </>
          ) : (
            <Empty says={s.groups.none} href="/checklists" />
          )}
        </Block>
        <Block
          id="guias"
          title={s.guides.title}
          all={guides.length > 0 && { label: s.guides.all, href: '/guardadas' }}
        >
          {!premium ? (
            <PremiumLock>{s.guides.lock}</PremiumLock>
          ) : guides.length > 0 ? (
            <Lines rows={guides} art={art} />
          ) : (
            <Empty says={s.guides.none} href="/guias-dofus" />
          )}
        </Block>
      </div>
    </div>
  )
}
