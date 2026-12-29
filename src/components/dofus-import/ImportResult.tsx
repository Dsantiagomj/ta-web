import { useRef, type CSSProperties, type ReactNode } from 'react'

import { Disclosure } from '@/components/ui/Disclosure'
import type { Catalog } from '@/lib/dofus-import/catalog'
import type { Combined } from '@/lib/dofus-import/combine'
import type { QuestRow } from '@/lib/dofus-import/read'

import { importStrings } from './import-strings'
import { QuestCheck, type Choose } from './QuestCheck'
import type { ResultGroup, ResultView } from './result-view'

const s = importStrings.result

/** Bajo el mapa: lo que hay que revisar, lo que falta por leer y todas las misiones, por zonas. */
export function ImportResult({
  result: { doubts, unnamed },
  view,
  catalog,
  reading,
  disabled,
  onChoose,
  onOpen,
}: {
  result: Combined
  view: ResultView
  catalog: Catalog
  /** Aún quedan capturas: lo que falta no se sabe todavía. */
  reading: boolean
  disabled: boolean
  onChoose: Choose
  onOpen: (group: ResultGroup) => void
}) {
  const doubtsRef = useRef<HTMLUListElement>(null)
  const listRef = useRef<HTMLHeadingElement>(null)
  // La que se confirma se va de la lista con el foco puesto: pasa a la siguiente.
  const confirm: Choose = (id, on) => {
    onChoose(id, on)
    requestAnimationFrame(() =>
      (doubtsRef.current?.querySelector('input') ?? listRef.current)?.focus(),
    )
  }
  return (
    <fieldset className="imp-res" disabled={disabled} aria-labelledby="imp-res-h">
      {(doubts.size > 0 || unnamed.length > 0) && (
        <section>
          <h2 className="imp-h">{s.doubts}</h2>
          <p className="imp-sub">{s.doubtsHint}</p>
          <ul className="imp-doubts" ref={doubtsRef}>
            {[...doubts].map(([id, row]) => (
              <Doubt key={id} row={row}>
                <QuestCheck
                  quest={catalog.quest.get(id)!}
                  name={s.is(catalog.quest.get(id)!.name)}
                  on={false}
                  onChoose={confirm}
                />
              </Doubt>
            ))}
            {unnamed.map((row, index) => (
              <Doubt key={`${row.text}-${index}`} row={row}>
                <p className="imp-sub">{s.noName}</p>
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
            <ul className="imp-groups">
              {view.gaps.map(({ category, name = s.otherGroup, have, total }) => (
                <li key={category} className="imp-group imp-group--gap">
                  <b>{name}</b>
                  <span>{s.of(have, total)}</span>
                  <i style={{ '--ratio': have / total } as CSSProperties} aria-hidden="true" />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {view.groups.length > 0 && (
        <section>
          <h2 className="imp-h" ref={listRef} tabIndex={-1}>
            {s.list}
          </h2>
          <p className="imp-sub">{s.listHint}</p>
          <ul className="imp-groups">
            {view.groups.map((group) => (
              <li key={group.category}>
                <button type="button" className="imp-group" onClick={() => onOpen(group)}>
                  <b>{group.name ?? s.otherGroup}</b>
                  <span>{importStrings.quests(group.marked)}</span>
                </button>
              </li>
            ))}
          </ul>
          {view.achievements.length > 0 && (
            <Disclosure
              className="imp-achievements"
              summary={
                <span>
                  {s.achievements} ({view.achievements.length})
                </span>
              }
            >
              <ul>
                {view.achievements.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </Disclosure>
          )}
        </section>
      )}
    </fieldset>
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
