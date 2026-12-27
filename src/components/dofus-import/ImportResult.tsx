import type { ReactNode } from 'react'

import { Checkbox } from '@/components/ui/Checkbox'
import { Disclosure } from '@/components/ui/Disclosure'
import { ProgressTrack } from '@/components/ui/ProgressBar'
import type { Catalog, CatalogQuest } from '@/lib/dofus-import/catalog'
import type { Combined } from '@/lib/dofus-import/combine'
import type { QuestRow } from '@/lib/dofus-import/read'

import { importStrings } from './import-strings'
import { resultView, type QuestLine, type ResultGroup } from './result-view'

const s = importStrings.result

type Choose = (id: number, on: boolean) => void

/** Lo que se va a marcar y por qué, lo que hay que revisar y lo que falta por leer. */
export function ImportResult({
  result,
  catalog,
  choices,
  reading,
  disabled,
  onChoose,
}: {
  result: Combined
  catalog: Catalog
  choices: ReadonlyMap<number, boolean>
  /** Aún quedan capturas: lo que falta no se sabe todavía. */
  reading: boolean
  disabled: boolean
  onChoose: Choose
}) {
  const view = resultView(result, catalog, choices)
  const { total, doubts, unnamed } = result
  return (
    <fieldset className="imp-res" disabled={disabled} aria-labelledby="imp-res-h">
      <section>
        <h2 className="imp-h" id="imp-res-h">
          {s.title}
        </h2>
        <p className="imp-res__n">
          {view.count} <span>{s.unit(view.count)}</span>
        </p>
        {view.reasons.length > 0 && (
          <p className="imp-res__why">
            {view.reasons.map(([reason, count]) => s.why[reason](count)).join(', ')}.
          </p>
        )}
        {total !== null && <InGame have={Math.min(view.count, total)} total={total} />}
      </section>

      {(doubts.size > 0 || unnamed.length > 0) && (
        <section>
          <h2 className="imp-h">{s.doubts}</h2>
          <p className="imp-sub">{s.doubtsHint}</p>
          <ul className="imp-doubts">
            {[...doubts].map(([id, row]) => (
              <Doubt key={id} row={row}>
                <QuestCheck
                  quest={catalog.quest.get(id)!}
                  name={s.is(catalog.quest.get(id)!.name)}
                  on={false}
                  onChoose={onChoose}
                />
              </Doubt>
            ))}
            {unnamed.map((row, index) => (
              <Doubt key={`${row.text}-${index}`} row={row}>
                <p className="imp-cap__detail">{s.noName}</p>
              </Doubt>
            ))}
          </ul>
        </section>
      )}

      {!reading && (view.gaps.length > 0 || view.unseen > 0) && (
        <section>
          <h2 className="imp-h">{s.gaps}</h2>
          <p className="imp-sub">
            {[view.gaps.length > 0 && s.gapsHint, view.unseen > 0 && s.unseen(view.unseen)]
              .filter(Boolean)
              .join(' ')}
          </p>
          {view.gaps.length > 0 && (
            <ul className="imp-gaps">
              {view.gaps.map(({ category, name, have, total: inGame }) => (
                <li key={category}>
                  <b>{name}</b>
                  <span>{s.of(have, inGame)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <h2 className="imp-h">{s.list}</h2>
        <p className="imp-sub">{s.listHint}</p>
        {view.groups.map((group) => (
          <QuestGroup key={group.category} group={group} onChoose={onChoose} />
        ))}
        {view.achievements.length > 0 && (
          <Disclosure
            className="imp-group"
            summaryClassName="imp-group__s"
            summary={<GroupSummary name={s.achievements} note={String(view.achievements.length)} />}
          >
            <ul className="imp-group__list imp-group__list--plain">
              {view.achievements.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </Disclosure>
        )}
      </section>
    </fieldset>
  )
}

/** Cuántas de las que el juego da por terminadas ya están. */
function InGame({ have, total }: { have: number; total: number }) {
  return (
    <div className="imp-res__total">
      <p>{have >= total ? s.all(total) : s.missing(total, total - have)}</p>
      <ProgressTrack value={have} max={total} label={s.bar} />
    </div>
  )
}

function Doubt({ row, children }: { row: QuestRow; children: ReactNode }) {
  return (
    <li className="imp-doubt">
      {row.crop && (
        // eslint-disable-next-line @next/next/no-img-element -- un recorte de la captura del jugador
        <img
          src={row.crop.src}
          width={row.crop.width}
          height={row.crop.height}
          alt={s.rowRead(row.text)}
        />
      )}
      {children}
    </li>
  )
}

const GroupSummary = ({ name, note }: { name: string; note: string }) => (
  <>
    <span>{name}</span>
    <span className="imp-group__n">{note}</span>
  </>
)

function QuestGroup({ group, onChoose }: { group: ResultGroup; onChoose: Choose }) {
  const { name = s.otherGroup, marked, total, lines } = group
  const note =
    total !== undefined && total > marked ? s.of(marked, total) : importStrings.quests(marked)
  return (
    <Disclosure
      className="imp-group"
      summaryClassName="imp-group__s"
      summary={<GroupSummary name={name} note={note} />}
    >
      <ul className="imp-group__list">
        {lines.map((line) => (
          <li key={line.quest.id}>
            <QuestCheck
              quest={line.quest}
              name={line.quest.name}
              on={line.reason !== undefined}
              reason={line.reason}
              onChoose={onChoose}
            />
          </li>
        ))}
      </ul>
    </Disclosure>
  )
}

function QuestCheck({
  quest,
  name,
  on,
  reason,
  onChoose,
}: {
  quest: CatalogQuest
  name: string
  on: boolean
  reason?: QuestLine['reason']
  onChoose: Choose
}) {
  const notes = [reason && s.reason[reason], quest.level !== null && s.level(quest.level)]
  return (
    <label className="imp-row">
      <Checkbox checked={on} onChange={(event) => onChoose(quest.id, event.target.checked)} />
      <span className="imp-row__name">{name}</span>
      <small>{notes.filter(Boolean).join(' · ')}</small>
    </label>
  )
}
