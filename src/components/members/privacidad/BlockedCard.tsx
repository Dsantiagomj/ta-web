'use client'

import { useRef, useState } from 'react'

import { Card } from '@/components/ui/Card'
import { call } from '@/components/game/comments/call'
import { LineIcon } from '@/components/members/row-icons'
import { StaticImg } from '@/components/site/StaticImg'

import { privacidadStrings } from './strings'

const s = privacidadStrings.blocked

export type BlockedPerson = {
  /** El del bloqueo: sirve aunque el personaje ya no exista. */
  id: string
  /** `null` si esa persona borró el personaje. */
  name: string | null
  head: string | null
  since: string
}

/**
 * A quién bloqueó en el tablero o en un intercambio, y deshacerlo. La página solo la pone si hay alguien;
 * al desbloquear a la última persona, la tarjeta se queda y lo dice.
 */
export function BlockedCard({ people, trades }: { people: BlockedPerson[]; trades?: boolean }) {
  const [rows, setRows] = useState(people)
  const [busy, setBusy] = useState<string | null>(null)
  const [said, setSaid] = useState<{ text: string; failed: boolean } | null>(null)
  const title = useRef<HTMLHeadingElement>(null)

  async function unblock({ id, name }: BlockedPerson) {
    if (busy) return
    setBusy(id)
    setSaid(null)
    const { status } = await call(`/api/tablero/bloqueos/${id}`, { method: 'DELETE' })
    setBusy(null)
    if (status !== 204) return setSaid({ text: s.failed, failed: true })
    setRows((before) => before.filter((row) => row.id !== id))
    setSaid({ text: s.done(name), failed: false })
    // El botón que tenía el foco ya no está.
    title.current?.focus()
  }

  return (
    <Card as="section" className="mb-card mb-acc-card" aria-labelledby="priv-bloqueos">
      <h2 className="mb-h2" id="priv-bloqueos" ref={title} tabIndex={-1}>
        {s.title}
      </h2>
      <p className="mb-copy">{trades ? s.introTrades : s.intro}</p>
      {rows.length > 0 && (
        <ul className="mb-sessions" aria-label={s.title}>
          {rows.map((row) => (
            <li className="mb-session" key={row.id}>
              <LineIcon>
                {row.head ? (
                  <StaticImg src={row.head} width={64} height={64} />
                ) : (
                  (row.name?.slice(0, 1).toUpperCase() ?? '?')
                )}
              </LineIcon>
              <span className="mb-session__main">
                <strong>{row.name ?? s.deleted}</strong>
                <span>{s.since(row.since)}</span>
              </span>
              <button
                type="button"
                className="mb-btn mb-btn--secondary"
                aria-label={s.unblockLabel(row.name, row.since)}
                aria-busy={busy === row.id}
                disabled={busy !== null}
                onClick={() => void unblock(row)}
              >
                {busy === row.id ? s.pending : s.unblock}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p
        className={said?.failed ? 'mb-field__error' : 'mb-copy'}
        role={said?.failed ? 'alert' : 'status'}
        hidden={!said}
      >
        {said?.text}
      </p>
    </Card>
  )
}
