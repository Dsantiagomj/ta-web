import { useId, useState, type FormEvent } from 'react'

import { DOWN, Stroke } from '@/components/board/icons'
import { call } from '@/components/game/comments/call'
import { ScriptForm, SubmitButton, useTypedBefore } from '@/components/ui/ScriptForm'
import { SERVERS } from '@/lib/members/servers'
import { accountChanged } from '@/lib/site/me'

import type { TradeEnv } from './env'
import { tradeStrings } from './strings'

const s = tradeStrings.server

const pickedIn = (field: HTMLSelectElement) => field.value

/**
 * Sin servidor no hay con quién cambiar: se pregunta una vez y queda en el personaje. La lista sale en
 * cuanto la cuenta lo cuenta (`accountChanged`).
 */
export function ServerForm({ env: { character, say, changed } }: { env: TradeEnv }) {
  const id = useId()
  const [server, setServer] = useState('')
  const field = useTypedBefore(server, pickedIn, setServer)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { currentTarget: form } = event
    if (busy || !server) return
    setBusy(true)
    setError('')
    const { status } = await call(`/api/personajes/${character.id}`, {
      method: 'PATCH',
      body: { server },
    })
    setBusy(false)
    if (status !== 200) {
      return setError(status === 401 ? tradeStrings.errors.signedOut : s.failed)
    }
    say(s.saved(character.name))
    // El formulario se va en cuanto llegue la lista: el foco pasa a su pestaña.
    form
      .closest('.tb-win, dialog')
      ?.querySelector<HTMLElement>('.tb-seg__b[aria-pressed="true"]')
      ?.focus()
    accountChanged()
    changed()
  }

  return (
    <ScriptForm className="it-form it-srv" onSubmit={save} noValidate>
      <div className="tb-field">
        <label htmlFor={id}>{s.label(character.name)}</label>
        <span className="tb-sel">
          <select
            ref={field}
            id={id}
            value={server}
            onChange={(event) => setServer(event.target.value)}
          >
            <option value="" disabled>
              {s.pick}
            </option>
            {SERVERS.map((one) => (
              <option key={one}>{one}</option>
            ))}
          </select>
          <Stroke d={DOWN} />
        </span>
      </div>
      <p className="tb-quiet">{s.hint}</p>
      {error && (
        <p className="tb-err" role="alert">
          {error}
        </p>
      )}
      <div>
        <SubmitButton
          className="tb-btn"
          data-tone="primary"
          disabled={!server}
          aria-disabled={busy}
        >
          {busy ? s.saving : s.save}
        </SubmitButton>
      </div>
    </ScriptForm>
  )
}
