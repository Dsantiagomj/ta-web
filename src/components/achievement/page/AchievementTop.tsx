import { CoordinatesChip } from '@/components/game/Coordinates'
import { GAME_ICONS } from '@/components/game/game-icons'
import { LinkedText } from '@/components/game/QuestFacts'
import { QuestDoneTag } from '@/components/game/QuestDone'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { ArrowIcon } from '@/components/site/icons'
import { MetaParts } from '@/components/ui/MetaParts'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import { UpdatedDate } from '@/components/ui/UpdatedDate'
import type {
  AchievementNeeds,
  AchievementPageView,
  AchievementStart,
} from '@/lib/achievements/page'
import { achievementPageStrings as s } from '@/lib/achievements/strings'

import '@/components/game/game.css'

/** Los dibujos que acompañan a «Lo que necesitas». */
const MOST_ICONS = 3

/** «Empieza con **Hupe Esse** [7,-19]» o, si las da todas la misma persona, «Todas te las da». */
function Start({ start, path }: { start: AchievementStart; path?: number }) {
  const { name, coordinates, sole } = start
  return (
    <p className="lo__start" data-path={path}>
      {name ? (sole ? s.soleGiver : s.startsWith) : s.startsAt} {name && <strong>{name}</strong>}{' '}
      {coordinates && <CoordinatesChip {...coordinates} />}
    </p>
  )
}

/** Lo que va antes: «Antes tienes que hacer A, B y C.», cada una con su enlace. */
function Before({ lines }: { lines: AchievementPageView['facts']['prerequisites'] }) {
  if (lines.length === 0) return null
  return (
    <p className="lo__before">
      {lines.every((line) => line.quest) ? s.beforeQuests : s.beforeOthers}{' '}
      {lines.map((line, index) => (
        <span key={line.label} data-q={line.questId}>
          {index > 0 && (index === lines.length - 1 ? s.and(line.label) : ', ')}
          <LinkedText {...line} />
        </span>
      ))}
      .
    </p>
  )
}

/** Los dibujos de lo primero que hay que reunir, sin repetir: dicen de un vistazo qué es. */
function needIcons({ items, tasks, kamas }: AchievementNeeds): ImageAsset[] {
  const { src, size } = GAME_ICONS.kamas
  const all = [
    ...items.flatMap(({ item }) => item.icon ?? []),
    ...tasks.flatMap(({ boss }) => boss ?? []),
    ...(kamas ? [{ src, width: size, height: size }] : []),
  ]
  return [...new Map(all.map((icon) => [icon.src, icon])).values()].slice(0, MOST_ICONS)
}

/**
 * El texto de la cabecera de un logro (docs/agents/design/achievements-dofus.md, Achievement page):
 * las migas, el título, el subtítulo con la fecha, con quién se empieza, lo que va antes y los
 * botones. El mapa va a su lado (AchievementMap).
 */
export function AchievementTop({
  view,
  updated,
  needsId,
}: {
  view: AchievementPageView
  /** La fecha en que Torre cambió la página. */
  updated?: string | null
  /** El ancla de «Necesitarás»; sin nada que reunir, no está. */
  needsId?: string
}) {
  const { title, meta, start, facts, quests, paths, needs, breadcrumb } = view
  // Sin misiones comunes, cada vía empieza por la suya; donde basta con una, no se sabe por cuál.
  const begins = (quests.length > 0 ? [{ quests }] : paths).flatMap((way, path) => {
    if ('choice' in way) return []
    const href = way.quests.find((quest) => quest.href)?.href
    return href ? [{ href, path: quests.length > 0 ? undefined : path }] : []
  })
  const icons = needIcons(paths[0]?.needs ?? needs)
  return (
    <div className="lo__text">
      <Breadcrumb {...breadcrumb} />
      <h1 className="qhead__title">{title}</h1>
      <div className="lo__line">
        {meta.length > 0 && (
          <p className="lo__meta">
            <MetaParts parts={meta} separator={s.metaSeparator} />
          </p>
        )}
        <UpdatedDate value={updated} />
      </div>
      {quests.length + paths.length > 0 && <QuestDoneTag />}
      {start && (start.name || start.coordinates) && <Start start={start} />}
      {paths.map(
        ({ start }, path) =>
          start &&
          (start.name || start.coordinates) && <Start key={path} start={start} path={path} />,
      )}
      <Before lines={facts.prerequisites} />
      {(begins.length > 0 || needsId) && (
        <div className="lo__acts">
          {begins.map(({ href, path }) => (
            <a key={href} className="lo__go" href={href} data-path={path}>
              <span>{s.begin}</span>
              <ArrowIcon />
            </a>
          ))}
          {needsId && (
            <a className="lo__see" href={`#${needsId}`}>
              {icons.length > 1 && (
                <span aria-hidden="true">
                  {icons.map((icon) => (
                    <Picture key={icon.src} image={icon} alt="" />
                  ))}
                </span>
              )}
              {s.seeNeeds}
            </a>
          )}
        </div>
      )}
    </div>
  )
}
