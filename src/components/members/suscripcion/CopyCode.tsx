'use client'

import { copyText } from '@/components/ui/copy-text'

import { supportStrings } from './support-strings'

const s = supportStrings

/** Copia el código que va en el mensaje de la donación. */
export function CopyCode({ code }: { code: string }) {
  return (
    <button
      type="button"
      className="mb-btn mb-btn--secondary mb-btn--sm"
      aria-label={s.copyLabel}
      onClick={() => void copyText(code, { copied: s.copied, failed: s.failed })}
    >
      {s.copy}
    </button>
  )
}
