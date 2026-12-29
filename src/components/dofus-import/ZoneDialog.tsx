import { Dialog } from '@/components/ui/Dialog'

import { importStrings } from './import-strings'
import { QuestCheck, type Choose } from './QuestCheck'
import type { ResultGroup } from './result-view'

const s = importStrings

/** Una zona por dentro: sus misiones, para desmarcar la que no se haya hecho. */
export function ZoneDialog({
  open,
  title,
  groups,
  onChoose,
  onClose,
}: {
  open: boolean
  title: string
  groups: ResultGroup[]
  onChoose: Choose
  onClose: () => void
}) {
  return (
    <Dialog open={open} onClose={onClose} titleId="imp-zone-h" className="imp-zone">
      <div className="imp-zone__head">
        <h2 id="imp-zone-h">{title}</h2>
        <button type="button" className="imp-x" aria-label={s.zone.close} onClick={onClose}>
          <CrossIcon />
        </button>
      </div>
      <div className="imp-zone__in">
        {groups.map(({ category, name, marked, total = 0, lines }) => (
          <section key={category}>
            {groups.length > 1 && <h3>{name ?? s.result.otherGroup}</h3>}
            <p className="imp-sub">
              {total > lines.length ? s.zone.missing(marked, total) : s.zone.untick}
            </p>
            <ul className="imp-zone__list">
              {lines.map(({ quest, reason }) => (
                <li key={quest.id}>
                  <QuestCheck
                    quest={quest}
                    name={quest.name}
                    on={reason !== undefined}
                    reason={reason}
                    onChoose={onChoose}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  )
}

export const CrossIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
