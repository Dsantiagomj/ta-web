'use client'

import { useState } from 'react'

import { privacidadStrings } from './strings'

const s = privacidadStrings.data

type Phase = 'idle' | 'pending' | 'done' | 'rate_limited' | 'signed_out' | 'failed'

const FALLBACK_NAME = 'torrente-arcano-mis-datos.json'

/** El nombre del archivo que propone el servidor, o uno de reserva. */
function fileNameOf(response: Response): string {
  const header = response.headers.get('content-disposition') ?? ''
  return /filename="([^"]+)"/.exec(header)?.[1] ?? FALLBACK_NAME
}

/** «Descargar mis datos»: pide el JSON con `fetch` para poder decir qué pasó si falla. */
export function ExportCard() {
  const [phase, setPhase] = useState<Phase>('idle')

  async function download() {
    setPhase('pending')
    let response: Response
    try {
      response = await fetch('/api/cuenta/exportar', { credentials: 'same-origin' })
    } catch {
      return setPhase('failed')
    }
    if (response.status === 429) return setPhase('rate_limited')
    if (response.status === 401) return setPhase('signed_out')
    if (!response.ok) return setPhase('failed')

    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = fileNameOf(response)
    document.body.append(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setPhase('done')
  }

  const message =
    phase === 'rate_limited'
      ? s.rateLimited
      : phase === 'signed_out'
        ? s.signedOut
        : phase === 'failed'
          ? s.failed
          : null

  return (
    <section className="mb-card mb-acc-card" aria-labelledby="priv-datos">
      <h2 className="mb-h2" id="priv-datos">
        {s.title}
      </h2>
      <p className="mb-copy">{s.intro}</p>
      <div className="mb-actions">
        <button
          type="button"
          className="mb-btn mb-btn--secondary"
          onClick={download}
          disabled={phase === 'pending'}
          aria-busy={phase === 'pending'}
        >
          {phase === 'pending' ? s.pending : s.download}
        </button>
      </div>
      <p className="mb-copy" role="status">
        {phase === 'done' ? s.done : ''}
      </p>
      {message && (
        <p className="mb-field__error" role="alert">
          {message}
        </p>
      )}
    </section>
  )
}
