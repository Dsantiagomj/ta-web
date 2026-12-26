import { GAME_ICONS, OBJECTIVE_ICONS } from '@/components/game/game-icons'
import { CoordinatesChip } from '@/components/game/Coordinates'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import type { QuestRowView } from '@/lib/checklists/page'
import type { QuestPlaces } from '@/lib/checklists/places'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { CHECK, GameIcon } from './icons'
import { pageStrings as p } from './page-strings'
import { stepSettingsStrings } from './step-settings-strings'

/** «Entrégale a Wello: 3 x Muestra» con la cantidad en negrita, como el juego. */
function ObjectiveText({ text }: { text: string }) {
  return text
    .split(/(\d[\d\s]*) x /)
    .map((part, index) => (index % 2 === 1 ? <b key={index}>{part} × </b> : part))
}

/**
 * Los objetivos de la misión donde para el paso, con la línea de Torre delante del objetivo
 * donde para. Si para después del último (la etapa que DofusDB no lista), la línea va al final.
 */
function Route({
  route,
  places,
}: {
  route: NonNullable<QuestRowView['route']>
  places?: QuestPlaces['objectives']
}) {
  const { objectives, kids = [] } = route
  const end = objectives.length
  const place = (index: number) => Math.min(Math.max(index, 0), end)
  const lines = [
    ...route.lines.map((line, index) => ({
      at: place(line.at),
      row: (
        <li key={`line-${index}`} className={`ck-line ck-line--${line.kind}`}>
          {line.text}
        </li>
      ),
    })),
    ...kids.map((kid) => ({
      at: place(kid.at),
      row: (
        <li key={`kids-${kid.at}`} className="ck-line ck-line--child" role="note">
          {p.kidsHere(kid.names)}
        </li>
      ),
    })),
  ]
  const before = (index: number) =>
    lines.filter((entry) => entry.at === index).map((entry) => entry.row)
  const rows = objectives.map((objective, index) => {
    const { at, area } = places?.[index] ?? {}
    return (
      <li key={index} className="ck-o" data-i={index}>
        <span className="well ck-o__ic" aria-hidden="true">
          <GameIcon file={OBJECTIVE_ICONS[objective.kind]} px={22} />
        </span>
        <span className="ck-o__t">
          <ObjectiveText text={objective.text} />
          {/* La subzona en su línea, con «, » para quien no la ve. */}
          {area && (
            <span className="ck-o__area">
              <span className="sr-only">, </span>
              <span className="ck-o__a">{area}</span>
            </span>
          )}
        </span>
        <span data-ck-coord={index}>{at && <CoordinatesChip {...at} />}</span>
      </li>
    )
  })
  return (
    <ol className="ck-route" role="list">
      {rows.flatMap((row, index) => [...before(index), row])}
      {before(end)}
    </ol>
  )
}

export function QuestRow({
  quest,
  n,
  places,
}: {
  quest: QuestRowView
  n: number
  places?: QuestPlaces
}) {
  const kind = quest.kind === 'mandatory' ? null : s.questKinds[quest.kind]
  return (
    <li
      className="ck-q"
      data-q={quest.dofusId}
      data-q-step={n}
      data-q-name={quest.name}
      {...(quest.route && { 'data-routed': '' })}
      {...(quest.kind === 'optional' && { 'data-optional': '' })}
    >
      <div className="ck-q__row">
        <span className="ck-q__mark" aria-hidden="true">
          <GameIcon file={GAME_ICONS.quest} px={22} />
        </span>
        <span className="ck-q__x">
          {quest.href ? (
            // La guía en otra pestaña: la checklist se queda en su paso (decidido 2026-12-02).
            <a className="ck-q__t" href={quest.href} title={s.guideTitle} {...NEW_TAB}>
              {quest.name}
              <NewTabNote />
            </a>
          ) : (
            <span className="ck-q__t">{quest.name}</span>
          )}
          <span className="ck-q__m" data-ck-npc>
            {places?.npc}
          </span>
          {(kind || quest.anyOf) && (
            <span className="ck-q__m">
              {[kind, quest.anyOf && s.questAnyOf(quest.anyOf)].filter(Boolean).join(' · ')}
            </span>
          )}
          {/* La nota de Torre en su línea: pegada al tipo, una larga ocupaba varias líneas sin
              distinguirse de él. */}
          {quest.note && <span className="ck-q__m ck-q__note">{quest.note}</span>}
          <span className="ck-q__m ck-q__lock" data-ck-lock hidden />
          {/* Con la misión hecha y plegada (step-settings.ts), sus objetivos se piden aquí. */}
          {quest.route && (
            <button type="button" className="ck-hid__b hit-target" data-ck-peek hidden>
              {stepSettingsStrings.objectives}
            </button>
          )}
        </span>
        <span className="ck-q__side">
          <span data-ck-start>{places?.start && <CoordinatesChip {...places.start} />}</span>
          {quest.level != null && <span className="ck-q__lv">{s.questLevel(quest.level)}</span>}
        </span>
        {quest.kind !== 'take' && (
          <button
            type="button"
            className="ck-q__hit ck-js"
            aria-pressed="false"
            aria-label={p.markQuest(quest.name)}
            data-q-hit
            disabled
            data-ck-wait
            data-name={quest.name}
          >
            <span className="ck-q__ck">{CHECK}</span>
          </button>
        )}
      </div>
      {quest.route && <Route route={quest.route} places={places?.objectives} />}
    </li>
  )
}
