'use client'

import { type ComponentType, useEffect, useState } from 'react'

import { accountStrings as s } from './account-strings'
import type { Member } from './AccountButton'

// El hueco del botón de cuenta en la cabecera. Este módulo va en el trozo de JavaScript que
// cargan todas las páginas, así que es mínimo a propósito: ni `next/dynamic` ni `next/link`
// (juntos sumaban unos 4,6 KB y pasaban el presupuesto de 150 KB) ni el cliente de Better Auth.
// Pide /api/me una vez con `fetch` y solo si hay sesión baja el botón de verdad, en su propio
// trozo, pasándole la cuenta: quien no ha entrado nunca lo descarga, en ningún modo.
// - Encendido para todos (`on`): el servidor pinta un «Entrar» normal (las páginas son ISR, igual
//   para todos) y la isla lo cambia por el avatar si hay sesión.
// - Beta (`beta`): no se pinta nada. Visitantes y buscadores no ven ninguna entrada; quien ya
//   tiene sesión ve su botón en cuanto llega la respuesta.
type Shown = { Button: ComponentType<{ member: Member }>; member: Member }

export function AccountSlot({ mode }: { mode: 'beta' | 'on' }) {
  const [shown, setShown] = useState<Shown | null>(null)

  // Sincroniza con el servidor, fuera de React: pide /api/me una vez al montar y, solo con
  // sesión, el trozo del botón.
  useEffect(() => {
    let alive = true
    fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then(async (data: { signedIn?: unknown } | null) => {
        if (!alive || data?.signedIn !== true) return
        const loaded = await import('./AccountButton')
        if (alive && loaded.isMember(data)) {
          setShown({ Button: loaded.AccountButton, member: data })
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  if (shown) return <shown.Button member={shown.member} />
  if (mode === 'beta') return null
  return (
    // Un <a> normal a propósito: `next/link` en este trozo compartido costaba bytes en todas las
    // páginas, y /entrar es dinámica, así que la navegación completa no pierde nada.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className="acct-in" href="/entrar">
      {s.signIn}
    </a>
  )
}
