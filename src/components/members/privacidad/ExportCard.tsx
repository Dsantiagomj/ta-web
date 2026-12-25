'use client'

import { Card } from '@/components/ui/Card'
import { ScriptForm, SubmitButton } from '@/components/ui/ScriptForm'
import { useId, useState, type FormEvent } from 'react'

import { CodeField, useAccountCode } from './AccountCode'
import { privacidadStrings, type Written } from './strings'

const s = privacidadStrings.data

type Phase = 'idle' | 'pending' | 'done' | 'code_invalid' | 'rate_limited' | 'signed_out' | 'failed'

const FALLBACK_NAME = 'torrente-arcano-mis-datos.json'

/** El nombre del archivo que propone el servidor, o uno de reserva. */
function fileNameOf(response: Response): string {
  const header = response.headers.get('content-disposition') ?? ''
  return /filename="([^"]+)"/.exec(header)?.[1] ?? FALLBACK_NAME
}

/**
 * «Descargar mis datos»: primero un código al correo de la cuenta (SA-03), y con él se pide el
 * JSON con `fetch`, para poder decir qué pasó si falla. `written`: qué más se puede haber escrito.
 */
export function ExportCard({ email, ...written }: { email: string } & Written) {
  const id = useId()
  const code = useAccountCode('export')
  const [phase, setPhase] = useState<Phase>('idle')

  async function download(event: FormEvent) {
    event.preventDefault()
    if (!code.ready || phase === 'pending') return
    setPhase('pending')
    let response: Response
    try {
      response = await fetch('/api/cuenta/exportar', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(code.body()),
      })
    } catch {
      return setPhase('failed')
    }
    if (response.status === 403) {
      code.clearCode()
      return setPhase('code_invalid')
    }
    if (response.status === 429) return setPhase('rate_limited')
    if (response.status === 401) return setPhase('signed_out')
    if (!response.ok) return setPhase('failed')

    let file: Blob
    try {
      file = await response.blob()
    } catch {
      // El servidor ya gastó el código al empezar a mandar el archivo: hace falta otro.
      code.reset()
      return setPhase('failed')
    }
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = fileNameOf(response)
    document.body.append(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    // El código ya se gastó: la próxima descarga pide otro.
    code.reset()
    setPhase('done')
  }

  const message =
    phase === 'code_invalid'
      ? s.codeInvalid
      : phase === 'rate_limited'
        ? s.rateLimited
        : phase === 'signed_out'
          ? s.signedOut
          : phase === 'failed'
            ? s.failed
            : null
  const pending = phase === 'pending'

  return (
    <Card as="section" className="mb-card mb-acc-card" aria-labelledby="priv-datos">
      <h2 className="mb-h2" id="priv-datos">
        {s.title}
      </h2>
      <p className="mb-copy">{s.intro(written)}</p>
      <ScriptForm className="mb-form" onSubmit={download} noValidate>
        <CodeField
          id={id}
          email={email}
          code={code}
          disabled={pending}
          invalid={phase === 'code_invalid'}
          describedBy={message ? `${id}-err` : undefined}
        />
        {code.sent && (
          <div className="mb-actions">
            <SubmitButton
              className="mb-btn mb-btn--secondary"
              disabled={!code.ready || pending}
              aria-busy={pending}
            >
              {pending ? s.pending : s.download}
            </SubmitButton>
          </div>
        )}
      </ScriptForm>
      <p className="mb-copy" role="status">
        {phase === 'done' ? s.done : ''}
      </p>
      {message && (
        <p className="mb-field__error" id={`${id}-err`} role="alert">
          {message}
        </p>
      )}
    </Card>
  )
}
