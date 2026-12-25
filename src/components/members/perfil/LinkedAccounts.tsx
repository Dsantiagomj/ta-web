'use client'

import { useId, useState } from 'react'

import { authPost } from '@/lib/members/client/auth-api'

import { Card } from '@/components/ui/Card'
import { DiscordMark, GoogleMark } from '@/components/members/entrar/providers'
import { LineIcon } from '@/components/members/row-icons'

import { Feedback } from './Feedback'
import { PROVIDERS, canUnlink, errorText, type AccountRow, type ProviderId } from './perfil-rules'
import { perfilStrings as s } from './perfil-strings'

type Props = {
  /** Los proveedores con id y secreto en el servidor. */
  providers: readonly ProviderId[]
  accounts: AccountRow[]
  /** Un mensaje de vinculación fallida que trae la vuelta del proveedor (`?error=`). */
  returnError: string | null
  /** Tras desvincular, la lista nueva. */
  onUnlinked: (providerId: string) => void
  navigate?: (url: string) => void
}

const goTo = (url: string) => window.location.assign(url)

/** «Cuentas vinculadas»: Google y Discord, con «Vincular» y «Desvincular». */
export function LinkedAccounts({
  providers,
  accounts,
  returnError,
  onUnlinked,
  navigate = goTo,
}: Props) {
  const id = useId()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(returnError)
  const [done, setDone] = useState<string | null>(null)

  // Los configurados en el servidor y, si ya estaba vinculado, también el que ya no lo esté.
  const shown = PROVIDERS.filter(
    (p) => providers.includes(p.id) || accounts.some((a) => a.providerId === p.id),
  )
  if (shown.length === 0) return null

  async function link(provider: ProviderId) {
    if (busy) return
    setBusy(provider)
    setError(null)
    setDone(null)
    const result = await authPost<{ url?: string }>('/link-social', {
      provider,
      callbackURL: '/cuenta/perfil',
      errorCallbackURL: '/cuenta/perfil',
    })
    if (!result.ok || !result.data?.url) {
      setBusy(null)
      setError(result.ok ? s.linkFailedGeneric : errorText(result.code, result.status))
      return
    }
    // La pantalla del proveedor sustituye esta página; el botón se queda en «Abriendo…».
    navigate(result.data.url)
  }

  async function unlink(provider: ProviderId, label: string) {
    const row = accounts.find((a) => a.providerId === provider)
    if (busy || !row || !canUnlink(accounts)) return
    setBusy(provider)
    setError(null)
    setDone(null)
    // Better Auth 1.7 identifica la cuenta por su id de fila (el `id` de list-accounts), no por
    // el proveedor. Exige además una sesión reciente (`freshAge`, un día): ver SESSION_NOT_FRESH.
    const result = await authPost('/unlink-account', { accountId: row.id })
    setBusy(null)
    if (!result.ok) {
      setError(errorText(result.code, result.status))
      return
    }
    setDone(s.unlinked(label))
    onUnlinked(provider)
  }

  const last = !canUnlink(accounts)
  return (
    <Card as="section" className="mb-card mb-acc-card" aria-labelledby={`${id}-h`}>
      <h2 className="mb-h2" id={`${id}-h`}>
        {s.linkedHeading}
      </h2>
      <p className="mb-lead">{s.linkedLead}</p>
      <Feedback kind={error ? 'error' : done ? 'ok' : null}>{error ?? done}</Feedback>
      <ul className="mb-lines">
        {shown.map(({ id: provider, label }) => {
          const linked = accounts.some((a) => a.providerId === provider)
          const why = `${id}-${provider}-why`
          const working = busy === provider
          return (
            <li className="mb-line" key={provider}>
              <LineIcon brand={provider === 'discord' ? 'discord' : undefined}>
                {provider === 'discord' ? <DiscordMark /> : <GoogleMark />}
              </LineIcon>
              <div className="mb-line__main">
                <b>{label}</b>
                <span>{linked ? s.linkedYes : s.linkedNo}</span>
                {linked && last && (
                  <span className="mb-line__why" id={why}>
                    {s.unlinkLast}
                  </span>
                )}
              </div>
              <div className="mb-line__side">
                {linked ? (
                  <button
                    type="button"
                    className="mb-btn mb-btn--secondary"
                    aria-disabled={last || working || busy !== null}
                    aria-describedby={last ? why : undefined}
                    onClick={() => unlink(provider, label)}
                  >
                    {working ? s.unlinking : s.unlink}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="mb-btn mb-btn--secondary"
                    aria-disabled={busy !== null}
                    onClick={() => link(provider)}
                  >
                    {working ? s.linking : s.link(label)}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
