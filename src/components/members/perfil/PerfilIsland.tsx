'use client'

import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'

import { authGet } from '@/lib/members/client/auth-api'

import { Card } from '@/components/ui/Card'
import { LineIcon, LockIcon } from '@/components/members/row-icons'

import { EmailChange } from './EmailChange'
import { LinkedAccounts } from './LinkedAccounts'
import { NameForm } from './NameForm'
import { PasswordChange } from './PasswordChange'
import { hasPassword, socialNames, type AccountRow, type ProviderId } from './perfil-rules'
import { perfilStrings as s } from './perfil-strings'

export type PerfilProps = {
  name: string
  email: string
  avatar: string | null
  /** Si la imagen es una que subió el miembro. */
  avatarUploaded: boolean
  hasCharacter: boolean
  /** Apariencia (S7), que va debajo de «Tú». */
  appearance?: ReactNode
  /** Los proveedores configurados en el servidor. */
  providers: readonly ProviderId[]
  /** El mensaje de `?error=` si el proveedor devolvió al miembro sin vincular. */
  linkError: string | null
  navigate?: (url: string) => void
}

type Loaded =
  { state: 'loading' } | { state: 'failed' } | { state: 'ready'; accounts: AccountRow[] }

/** La pestaña Perfil: nombre, acceso (correo y contraseña) y cuentas vinculadas. */
export function PerfilIsland({
  name,
  email,
  avatar,
  avatarUploaded,
  hasCharacter,
  appearance,
  providers,
  linkError,
  navigate,
}: PerfilProps) {
  const id = useId()
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })

  const load = useCallback(async () => {
    setLoaded({ state: 'loading' })
    const result = await authGet<AccountRow[]>('/list-accounts')
    setLoaded(
      result.ok && Array.isArray(result.data)
        ? { state: 'ready', accounts: result.data }
        : { state: 'failed' },
    )
  }, [])

  useEffect(() => {
    // La carga inicial: la respuesta de /list-accounts es el estado externo que se sincroniza.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  const accounts = loaded.state === 'ready' ? loaded.accounts : []

  return (
    <div className="mb-perfil mb-duo">
      <div className="mb-duo__col">
        <NameForm
          name={name}
          avatar={avatar}
          avatarUploaded={avatarUploaded}
          hasCharacter={hasCharacter}
        />
        <Card as="section" className="mb-card mb-acc-card" aria-labelledby={`${id}-access`}>
          <h2 className="mb-h2" id={`${id}-access`}>
            {s.accessHeading}
          </h2>
          <div className="mb-lines">
            <EmailChange email={email} />
            {loaded.state === 'loading' && (
              <p className="mb-line mb-muted" role="status">
                {s.accountsLoading}
              </p>
            )}
            {loaded.state === 'failed' && (
              <div className="mb-line">
                <div className="mb-line__main">
                  <span role="alert">{s.accountsFailed}</span>
                </div>
                <div className="mb-line__side">
                  <button type="button" className="mb-btn mb-btn--secondary" onClick={load}>
                    {s.accountsRetry}
                  </button>
                </div>
              </div>
            )}
            {loaded.state === 'ready' &&
              (hasPassword(accounts) ? (
                <PasswordChange />
              ) : (
                <div className="mb-line">
                  <LineIcon>
                    <LockIcon />
                  </LineIcon>
                  <div className="mb-line__main">
                    <b>{s.passwordLabel}</b>
                    <span>
                      {s.passwordSocialOnly(socialNames(accounts) || s.passwordSocialFallback)}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </Card>
      </div>
      <div className="mb-duo__col">
        {appearance}
        {loaded.state === 'ready' && (
          <LinkedAccounts
            providers={providers}
            accounts={accounts}
            returnError={linkError}
            navigate={navigate}
            onUnlinked={(providerId) =>
              setLoaded({
                state: 'ready',
                accounts: accounts.filter((a) => a.providerId !== providerId),
              })
            }
          />
        )}
      </div>
    </div>
  )
}
