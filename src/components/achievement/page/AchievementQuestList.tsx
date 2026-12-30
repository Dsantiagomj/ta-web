import { CoordinatesChip } from '@/components/game/Coordinates'
import { questMarkAttr } from '@/lib/checklists/progress/quest-mark'
import type { PageQuest, QuestPath } from '@/lib/achievements/page'
import { achievementPageStrings as s } from '@/lib/achievements/strings'

import { questAnchor } from './quest-anchor'
import { Segments } from './Segments'

/** Una misión: su número, su título, que abre la guía, su nivel, quién la da y dónde. */
function QuestRow({ quest, idPrefix }: { quest: PageQuest; idPrefix: string }) {
  const { index, position, path, title, href, level, who, coordinates } = quest
  return (
    <li
      className="lo-quest"
      id={`${idPrefix}${questAnchor(index)}`}
      data-i={index}
      data-path={path}
      data-q={questMarkAttr(quest.questIds, quest.allQuests)}
    >
      {/* El <ol> ya dice el número a los lectores de pantalla. */}
      <span className="lo-quest__n" aria-hidden="true">
        {position}
      </span>
      <div className="lo-quest__t">
        <h3>{href ? <a href={href}>{title}</a> : title}</h3>
        {(level || who || coordinates) && (
          <p>
            {level && <span>{s.questLevel(level)}</span>}
            {who && <span>{who}</span>}
            {coordinates && <CoordinatesChip {...coordinates} />}
          </p>
        )}
      </div>
    </li>
  )
}

const List = ({ quests, idPrefix }: { quests: PageQuest[]; idPrefix: string }) => (
  <ol className="lo__quests" role="list" start={quests[0]!.position}>
    {quests.map((quest) => (
      <QuestRow key={quest.index} quest={quest} idPrefix={idPrefix} />
    ))}
  </ol>
)

/**
 * Las misiones del logro, en orden (docs/agents/design/achievements-dofus.md, Achievement quests).
 * Con vías, las comunes, el selector y las de la vía elegida, que siguen la numeración: el mapa y
 * «Necesitarás» cambian con ella, sin JavaScript.
 */
export function AchievementQuestList({
  quests,
  paths,
  idPrefix = '',
}: {
  quests: PageQuest[]
  paths: QuestPath[]
  /** Solo en /sistema, que la repite por tema: que los ids no se repitan. */
  idPrefix?: string
}) {
  const all = quests.length + paths.reduce((sum, path) => sum + path.quests.length, 0)
  if (all === 0) return null
  return (
    <section className="lo__sec lo__sec--quests" aria-labelledby={`${idPrefix}misiones`}>
      <div className="lo__head">
        <h2 id={`${idPrefix}misiones`}>{s.questsHeading(all)}</h2>
      </div>
      {quests.length > 0 && <List quests={quests} idPrefix={idPrefix} />}
      {paths.length > 0 && (
        <>
          <Segments
            kind="via"
            idPrefix={idPrefix}
            legend={s.pathsLead(quests.length + 1, paths.length)}
            options={paths.map((path, index) => ({ value: String(index), label: path.name }))}
          />
          {paths.map((path, index) => (
            <div key={index} className="lo__path" data-path={index}>
              <List quests={path.quests} idPrefix={idPrefix} />
            </div>
          ))}
        </>
      )}
    </section>
  )
}
