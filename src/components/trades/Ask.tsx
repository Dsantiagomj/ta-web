import { useEffect, useRef, type ReactNode } from 'react'

import { call } from '@/components/game/comments/call'

import type { TradeEnv } from './env'
import { errorText } from './logic'
import { personStrings as s } from './person-strings'
import type { Trader } from './types'

/** Una pregunta antes de algo que no se deshace, en su sitio y sin tapar nada. */
export function Ask({
  text,
  yes,
  tone,
  busy,
  onYes,
  onBack,
  children,
}: {
  text: string
  yes: string
  tone: 'primary' | 'danger'
  busy: boolean
  onYes: () => void
  onBack: () => void
  children?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  // Lleva el foco del navegador a la pregunta, entera a la vista.
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' })
    box.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [])
  return (
    <div
      ref={box}
      className="tb-ask"
      role="group"
      aria-label={s.ask.label}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        // Cancela la pregunta, no cierra el panel.
        event.preventDefault()
        event.stopPropagation()
        onBack()
      }}
    >
      <p>{text}</p>
      {children}
      <div className="tb-acts">
        <button type="button" className="tb-btn" data-tone="ghost" onClick={onBack}>
          {s.ask.back}
        </button>
        <button
          type="button"
          className="tb-btn"
          data-tone={tone}
          aria-disabled={busy}
          onClick={() => !busy && onYes()}
        >
          {yes}
        </button>
      </div>
    </div>
  )
}

/** Bloquea a alguien y vuelve a la lista; devuelve por qué no se pudo, o nada si salió. */
export async function blockPerson(env: TradeEnv, person: Trader): Promise<string | void> {
  const { status, data } = await call(`/api/tablero/bloqueos/${person.id}`, { method: 'PUT' })
  if (status < 200 || status >= 300) return errorText(status, data?.error)
  env.say(s.block.done(person.name))
  env.changed()
  env.go({ trade: '', counter: false, person: '' })
}
