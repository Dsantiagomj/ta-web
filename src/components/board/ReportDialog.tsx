import { REPORT_REASONS, type ReportReason } from '@/lib/comments/rules'

import { quoteText, reportError, reportReasons, reportStrings as s } from './report-strings'
import { ReportBox } from './ReportBox'
import type { BoardPost, ThreadMessage } from './types'

/**
 * Reportar un anuncio o un mensaje suyo. Se baja al usarlo y no comparte textos ni lógica con el
 * panel: un módulo de los dos iría en un trozo aparte y el panel pesaría más al abrirlo.
 */
export function ReportDialog({
  post,
  message,
  onSend,
  onClose,
}: {
  post: BoardPost
  message?: ThreadMessage
  /** Lo envía; devuelve la respuesta del servidor si no se pudo, o nada si salió. */
  onSend: (reason: ReportReason) => Promise<{ status: number; code?: string } | void>
  onClose: () => void
}) {
  const { author, body } = message ?? post
  return (
    <ReportBox
      title={message ? s.message : s.post}
      quote={quoteText(author, body)}
      reasons={REPORT_REASONS.map((one) => [one, reportReasons[one]] as const)}
      hint={message ? s.hint.message : s.hint.post}
      onSend={async (reason) => {
        const failed = await onSend(reason)
        if (failed) return reportError(failed.status, failed.code)
      }}
      onClose={onClose}
    />
  )
}
