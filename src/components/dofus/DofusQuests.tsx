import { type CSSProperties, Fragment } from 'react'

import { GAME_ICONS, type GameIconName } from '@/components/game/game-icons'
import { SiteOrWebLink } from '@/components/site/NewTab'
import { cx } from '@/components/ui/cx'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import { questMarkAttr } from '@/lib/checklists/progress/quest-mark'
import type { DofusQuestCard } from '@/lib/dofus-guides/page'
import type { PathQuest, PathStop } from '@/lib/dofus-guides/path-view'
import { dofusPageStrings as s } from '@/lib/dofus-guides/strings'

import { sway } from './trail'

/** Con dos misiones no hay zigzag: el camino baja recto. */
const SWAY_FROM = 3
const GIVER_SIZES = '80px'

/** La flecha de lo que lleva a otra página. */
export const GoIcon = () => (
  <svg className="dquest__go" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M6 3.5 10.5 8 6 12.5" />
  </svg>
)

/** Quien da la misión, de pie; sin él, el libro de misiones del juego (o el icono que toque). */
export function QuestFigure({
  giver,
  icon = 'quest',
}: {
  giver?: ImageAsset
  icon?: GameIconName
}) {
  const file = GAME_ICONS[icon]
  return (
    <span className={cx('dquest__npc', !giver && 'dquest__npc--icon')} aria-hidden="true">
      {giver ? (
        <Picture image={giver} alt="" sizes={GIVER_SIZES} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- icono ya convertido
        <img src={file.src} width={file.size} height={file.size} alt="" loading="lazy" />
      )}
    </span>
  )
}

/** El título de Torre: entero, o en trozos si enlaza varias guías. */
function QuestTitle({ quest }: { quest: DofusQuestCard }) {
  if (quest.links) {
    return quest.links.map((piece, index) =>
      piece.href ? (
        <SiteOrWebLink key={index} href={piece.href}>
          {piece.text}
        </SiteOrWebLink>
      ) : (
        <Fragment key={index}>{piece.text}</Fragment>
      ),
    )
  }
  return quest.href ? <SiteOrWebLink href={quest.href}>{quest.title}</SiteOrWebLink> : quest.title
}

const questFacts = (quest: DofusQuestCard) => {
  if (quest.kind === 'link') return quest.note
  const facts = [quest.level && s.level(quest.level), !quest.href && !quest.links && s.noGuide]
    .filter(Boolean)
    .join(', ')
  // La nota de Torre suele venir entre paréntesis: «Nivel 20 (solo empezarla)».
  return [facts, quest.note].filter(Boolean).join(' ') || undefined
}

/** Lo que marca una fila con Premium; un enlace suelto no es una misión. */
const questMark = (quest: PathQuest) =>
  quest.kind === 'link' ? undefined : questMarkAttr(quest.questIds, quest.allQuests)
export const marksQuest = (quest: PathQuest) => questMark(quest) !== undefined

/** El camino tiene misiones que abrir «Encima del juego», no solo enlaces y texto. */
export const hasQuests = (stops: readonly PathStop[]) =>
  stops.some(({ quests }) => quests.some(({ kind }) => kind !== 'link'))

/**
 * Las misiones de una parada (DESIGN.md, Dofus guide page): quien la da, el título de Torre y su
 * nivel, y la fila entera abre la guía. Una fila de varias guías enlaza cada trozo. `scenes`
 * dice qué paisaje de la página le toca a cada una; data-q, las misiones que marca con Premium.
 */
export function DofusQuests({
  quests,
  sceneOf = () => undefined,
}: {
  quests: PathQuest[]
  sceneOf?: (quest: PathQuest) => number | undefined
}) {
  return (
    <ol role="list" className="dquests">
      {quests.map((quest, index) => {
        const facts = questFacts(quest)
        return (
          <li
            key={quest.id}
            id={quest.id}
            className="dquest"
            style={{ '--x': quests.length >= SWAY_FROM ? sway(index) : 0 } as CSSProperties}
            data-scene={sceneOf(quest)}
            data-q={questMark(quest)}
            // Un enlace suelto no es una misión: la barra no lo cuenta (way-record.ts).
            data-link={quest.kind === 'link' ? '' : undefined}
          >
            <QuestFigure giver={quest.giver} />
            <span className="dquest__t">
              <span className={quest.links ? 'dquest__name dquest__name--many' : 'dquest__name'}>
                <QuestTitle quest={quest} />
                {quest.href && !quest.links && <GoIcon />}
              </span>
              {facts && <small>{facts}</small>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
