import { CoordinatesChip } from '@/components/game/Coordinates'
import { questMarkAttr } from '@/lib/checklists/progress/quest-mark'
import type { PageQuest, QuestPath } from '@/lib/achievements/page'
import { achievementPageStrings as s } from '@/lib/achievements/strings'

import { questAnchor } from './quest-anchor'
import { Segments } from './Segments'

/** Una misión: su número, su título, que abre la guía, su nivel, quién la da y dónde. */
function QuestRow({
  quest,
  idPrefix,
  numbered,
}: {
  quest: PageQuest
  idPrefix: string
  /** Lleva su número del alineamiento, que puede repetirse. */
  numbered: boolean
}) {
  const { index, position, path, title, href, level, order, who, coordinates } = quest
  return (
    <li
      className="lo-quest"
      id={`${idPrefix}${questAnchor(index)}`}
      data-i={index}
      data-path={path}
      data-q={questMarkAttr(quest.questIds, quest.allQuests)}
      value={numbered ? position : undefined}
    >
      {/* El <ol> ya dice el número a los lectores de pantalla. */}
      <span className="lo-quest__n" aria-hidden="true">
        {position}
      </span>
      <div className="lo-quest__t">
        <h3>{href ? <a href={href}>{title}</a> : title}</h3>
        {(level || order || who || coordinates) && (
          <p>
            {level && <span>{s.questLevel(level)}</span>}
            {order && <span>{order}</span>}
            {who && <span>{who}</span>}
            {coordinates && <CoordinatesChip {...coordinates} />}
          </p>
        )}
      </div>
    </li>
  )
}

const List = ({
  quests,
  idPrefix,
  numbered = false,
}: {
  quests: PageQuest[]
  idPrefix: string
  numbered?: boolean
}) => (
  <ol className="lo__quests" role="list" start={quests[0]!.position}>
    {quests.map((quest) => (
      <QuestRow key={quest.index} quest={quest} idPrefix={idPrefix} numbered={numbered} />
    ))}
  </ol>
)

/**
 * Las misiones del logro, en orden (docs/agents/design/achievements-dofus.md, Achievement quests).
 * Con vías, las comunes, el selector y las de la vía elegida, que siguen la numeración: el mapa y
 * «Necesitarás» cambian con ella, sin JavaScript. En un logro de alineamiento cada vía es una ciudad.
 */
export function AchievementQuestList({
  quests,
  paths,
  asks,
  idPrefix = '',
}: {
  quests: PageQuest[]
  paths: QuestPath[]
  /** Lo que pide el juego en un logro de alineamiento, dicho en una frase. */
  asks?: string
  /** Solo en /sistema, que la repite por tema: que los ids no se repitan. */
  idPrefix?: string
}) {
  const all = quests.length + paths.reduce((sum, path) => sum + path.quests.length, 0)
  if (all === 0) return null
  const cities = paths.some(({ city }) => city)
  return (
    <section className="lo__sec lo__sec--quests" aria-labelledby={`${idPrefix}misiones`}>
      <div className="lo__head">
        <h2 id={`${idPrefix}misiones`}>
          {cities
            ? paths.map(({ name, choice }, index) => (
                <span key={index} data-path={index}>
                  {choice ? s.cityOrders(name) : s.cityQuests(name)}
                </span>
              ))
            : s.questsHeading(all)}
        </h2>
      </div>
      {asks && (
        <p className="lo__asks">
          {asks}
          {paths[0]?.choice && ` ${s.oneOrder}`}
        </p>
      )}
      {quests.length > 0 && <List quests={quests} idPrefix={idPrefix} />}
      {paths.length > 0 && (
        <>
          <Segments
            kind="via"
            idPrefix={idPrefix}
            legend={cities ? s.citiesLead : s.pathsLead(quests.length + 1, paths.length)}
            hiddenLegend={cities}
            options={paths.map(({ name, city }, index) => ({
              value: String(index),
              label: name,
              ...(city && { city }),
            }))}
          />
          {paths.map((path, index) => (
            <div
              key={index}
              className="lo__path"
              data-path={index}
              data-city={path.city}
              data-choice={path.choice && ''}
            >
              <List quests={path.quests} idPrefix={idPrefix} numbered={path.city !== undefined} />
            </div>
          ))}
        </>
      )}
    </section>
  )
}
