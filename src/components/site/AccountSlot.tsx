'use client'

import { type ComponentType, useEffect, useState } from 'react'

import { ACCOUNT_CHANGED_EVENT } from '@/lib/site/account-events'
import { takeSharedMe } from '@/lib/site/shared-me'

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
/**
 * Sin sesión (la respuesta lo dice, no un fallo de red) no quedan copias sin conexión de la
 * cuenta en el dispositivo (PREM-14). Solo baja ese código si hay algo que borrar. La clave es
 * `OFFLINE_KEY` de src/lib/offline/device.ts, copiada para no sumar ese módulo a todas las
 * páginas (account-slot.test.tsx comprueba que coinciden).
 */
export const OFFLINE_KEY_COPY = 'ta-web:offline'
function forgetOfflineCopies() {
  try {
    if (localStorage.getItem(OFFLINE_KEY_COPY) === null) return
  } catch {
    return
  }
  void import('@/lib/offline/start').then((m) => m.forgetThisDevice()).catch(() => {})
}

type Shown = { Button: ComponentType<{ member: Member }>; member: Member }
type Me = { signedIn?: unknown; premium?: unknown }

export function AccountSlot({ mode }: { mode: 'beta' | 'on' }) {
  const [shown, setShown] = useState<Shown | null>(null)

  // Sincroniza con el servidor, fuera de React: pide /api/me al montar y, solo con sesión, el
  // trozo del botón. /cuenta avisa con ACCOUNT_CHANGED_EVENT cuando cambia la imagen o el
  // personaje, y entonces se vuelve a pedir. Con anuncios, la primera vez usa la petición que ya
  // empezó su script en el <head> (src/lib/site/shared-me.ts). Cada respuesta deja también el
  // tema que corresponde al derecho (los temas de Premium); si falla, no se sabe y no se toca.
  // Va con import() del desplegable, que ya lo carga HeaderIsland: la guía no paga otra carga.
  useEffect(() => {
    let alive = true
    const load = () =>
      (
        (takeSharedMe() as Promise<Me | null> | null) ??
        fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' }).then(
          (response): Promise<Me | null> => (response.ok ? response.json() : Promise.resolve(null)),
        )
      )
        .then(async (data) => {
          if (data) {
            void import('../theme-picker/picker-ui').then((ui) => ui.applyPremium(data))
          }
          if (data?.signedIn === false) forgetOfflineCopies()
          if (!alive || data?.signedIn !== true) return
          const loaded = await import('./AccountButton')
          if (alive && loaded.isMember(data)) {
            setShown({ Button: loaded.AccountButton, member: data })
          }
        })
        .catch(() => {})
    void load()
    window.addEventListener(ACCOUNT_CHANGED_EVENT, load)
    return () => {
      alive = false
      window.removeEventListener(ACCOUNT_CHANGED_EVENT, load)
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
