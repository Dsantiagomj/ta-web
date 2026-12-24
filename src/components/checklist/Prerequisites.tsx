import { GAME_ICONS, JOB_ICONS, SPELL_ICONS } from '@/components/game/game-icons'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import { Picture } from '@/components/ui/Picture'
import type { ChecklistView, PrerequisiteRowView } from '@/lib/checklists/page'
import { PREREQUISITE_PART } from '@/lib/checklists/progress/store'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { NeedGroups } from './Needs'
import { CHECK, GameIcon } from './icons'
import { progressStrings as p } from './progress-strings'

/** El icono de un prerrequisito: su logro, su misión, hasta cuatro oficios o su hechizo. */
function PrerequisiteIcons({ icon }: { icon: PrerequisiteRowView['icon'] }) {
  if (icon.kind === 'achievement') {
    return icon.image ? (
      <Picture image={icon.image} alt="" />
    ) : (
      <GameIcon file={GAME_ICONS.achievement} px={28} />
    )
  }
  if (icon.kind === 'jobs') {
    return icon.jobs.slice(0, 4).map((job) => <GameIcon key={job} file={JOB_ICONS[job]} px={64} />)
  }
  if (icon.kind === 'spell') return <GameIcon file={SPELL_ICONS[icon.spell]} px={64} />
  return <GameIcon file={GAME_ICONS.quest} px={70} />
}

/**
 * Un prerrequisito como tarjeta, como en la web anterior: el icono, la zona, el título y el
 * detalle, que nombran su casilla. La casilla, invisible, cubre la tarjeta, así que pulsarla en
 * cualquier sitio lo marca; la guía va encima.
 */
function PrerequisiteCard({ row }: { row: PrerequisiteRowView }) {
  const id = `ck-pre-${row.key}`
  const icons = row.icon.kind === 'jobs' ? Math.min(row.icon.jobs.length, 4) : 1
  return (
    <li className="ck-pre" {...(row.optional && { 'data-optional': '' })}>
      <input
        type="checkbox"
        className="ck-pre__box ck-js"
        id={id}
        // Su nombre, el texto de Torre tal cual: la tarjeta lo enseña partido.
        aria-label={row.text}
        data-pre-check={row.key}
        disabled
        data-ck-wait
      />
      <label htmlFor={id} className="ck-pre__body" title={row.text} aria-hidden="true">
        <span
          className="ck-pre__ic well"
          {...(icons > 1 && { 'data-n': icons > 2 ? 4 : 2 })}
          aria-hidden="true"
        >
          <PrerequisiteIcons icon={row.icon} />
        </span>
        <span className="ck-pre__x">
          {row.zone && <span className="ck-pre__zone">{row.zone}</span>}
          <span className="ck-pre__t">{row.title}</span>
          {row.detail && <span className="ck-pre__d">{row.detail}</span>}
        </span>
      </label>
      <span className="ck-pre__side">
        {/* «Opcional» y el ✓ en la misma fila, arriba; la guía, abajo */}
        <span className="ck-pre__top">
          {row.optional && (
            <span className="ck-pre__tag" aria-hidden="true">
              {s.prerequisiteOptional}
            </span>
          )}
          <span className="ck-pre__ck ck-js" aria-hidden="true">
            {CHECK}
          </span>
        </span>
        {row.href && (
          <a className="ck-pre__guide hit-target" href={row.href} title={s.guideTitle} {...NEW_TAB}>
            {s.prerequisiteGuide}
            <span aria-hidden="true"> ↗</span>
            <NewTabNote />
          </a>
        )}
      </span>
    </li>
  )
}

/**
 * Prerrequisitos: la introducción de Torre, sus avisos y sus grupos, cada prerrequisito como
 * tarjeta con su casilla y cuántos hay hechos por grupo, y los objetos que piden.
 */
export function Prerequisites({ view }: { view: ChecklistView }) {
  const { intro, groups, notes, needs } = view.prerequisites
  return (
    <div className="ck-pad">
      <h2 className="sr-only">{s.tabs.prerequisites}</h2>
      <div className="ck-prebar ck-js">
        <p className="ck-muted">{p.prereqHowto}</p>
        <div>
          <button type="button" className="ck-btn" data-ck-pre="all" disabled data-ck-wait>
            {p.prereqAll}
          </button>{' '}
          <button type="button" className="ck-ghost" data-ck-pre="none" disabled data-ck-wait>
            {p.prereqNone}
          </button>
        </div>
      </div>
      {intro && <p className="ck-text ck-intro">{intro}</p>}
      {notes.length > 0 && (
        <section className="ck-notes" aria-labelledby="ck-notes-h">
          <h3 className="ck-micro ck-notes__h" id="ck-notes-h">
            {s.prerequisiteNotes}
          </h3>
          {notes.map((note, index) => (
            <div
              key={index}
              className="ck-notes__i"
              role="note"
              aria-labelledby={`ck-note-${index}`}
            >
              <h4 className="ck-notes__t" id={`ck-note-${index}`}>
                {note.title}
              </h4>
              <p className="ck-notes__p">{note.text}</p>
            </div>
          ))}
        </section>
      )}
      {groups.map((group, index) => (
        <section key={index} className="ck-pg" aria-labelledby={`ck-pg-${index}`}>
          <h3 className="ck-micro ck-pg__h" id={`ck-pg-${index}`}>
            {group.title}
            <span className="ck-pg__n ck-js" data-ck-pg-n aria-hidden="true" />
          </h3>
          <ul className="ck-pres" role="list">
            {group.rows.map((row) => (
              <PrerequisiteCard key={row.key} row={row} />
            ))}
          </ul>
        </section>
      ))}
      {needs.length > 0 && (
        <section className="ck-pg" aria-labelledby="ck-pg-needs">
          <h3 className="ck-micro ck-pg__h" id="ck-pg-needs">
            {s.prerequisiteNeeds}
          </h3>
          <NeedGroups groups={needs} heading={4} stepId={PREREQUISITE_PART} />
        </section>
      )}
    </div>
  )
}
