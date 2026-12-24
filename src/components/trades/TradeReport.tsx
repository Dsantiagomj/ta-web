import { quoteText, reportReasons } from '@/components/board/report-strings'
import { ReportBox } from '@/components/board/ReportBox'

import { personStrings as s } from './person-strings'
import type { Trader } from './types'

const REASONS = [...Object.entries(reportReasons), ['cheat', s.report.cheat] as const] as const

/** Reportar a la otra persona de un cambio o algo que escribió. Se baja al usarlo. */
export function TradeReport({
  person,
  body,
  onSend,
  onClose,
}: {
  person: Trader
  /** El mensaje que se reporta; sin él, la persona. */
  body: string | null
  onSend: (reason: string) => Promise<string | void>
  onClose: () => void
}) {
  return (
    <ReportBox
      title={body === null ? s.report.person(person.name) : s.report.message}
      quote={body === null ? undefined : quoteText(person, body)}
      reasons={REASONS}
      hint={s.report.hint(person.name)}
      onSend={onSend}
      onClose={onClose}
    />
  )
}
