import { Checkbox } from '@/components/ui/Checkbox'
import type { CatalogQuest } from '@/lib/dofus-import/catalog'

import { importStrings } from './import-strings'
import type { QuestLine } from './result-view'

const s = importStrings.result

export type Choose = (id: number, on: boolean) => void

/** Una misión con su casilla, por qué se marca y su nivel. */
export function QuestCheck({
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
