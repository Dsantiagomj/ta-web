'use client'

import { type ComponentType, useEffect, useState } from 'react'

import { getMe, subscribe } from '@/lib/site/me'

import type { Member } from './account-member'
import { signInLabel } from './account-entry-strings'

// El hueco del botón de cuenta en la cabecera. Este módulo va en el trozo de JavaScript que
// cargan todas las páginas, así que es mínimo a propósito: ni `next/dynamic` ni `next/link`
// (juntos sumaban unos 4,6 KB y pasaban el presupuesto, entonces de 150 KB) ni el cliente de Better Auth.
// Pregunta quién mira con `getMe` (src/lib/site/me.ts: una sola petición por página, y ninguna si
// nada indica que aquí se haya iniciado sesión) y solo si hay sesión baja el botón de verdad, en su propio
// trozo, pasándole la cuenta: quien no ha entrado nunca lo descarga, en ningún modo.
// - Encendido para todos (`on`): el servidor pinta un «Entrar» normal (las páginas son ISR, igual
//   para todos) y la isla lo cambia por el avatar si hay sesión. Con el indicio de sesión no llega
//   a verse: en su sitio va la cara del personaje hasta que responde (data-member, account.css).
// - Beta (`beta`): no se pinta nada. Visitantes y buscadores no ven ninguna entrada; quien ya
//   tiene sesión ve su botón en cuanto llega la respuesta.
type Shown = { Button: ComponentType<{ member: Member }>; member: Member }

export function AccountSlot({ mode }: { mode: 'beta' | 'on' }) {
  const [shown, setShown] = useState<Shown | null>(null)

  // Sincroniza con el servidor, fuera de React: quién mira, al montar y cuando /cuenta avisa de
  // que cambió la imagen o el personaje; solo con sesión, el trozo del botón. Cada respuesta deja
  // también el tema que corresponde al derecho (los temas de Premium); sin respuesta (falló, o no
  // se preguntó) no se toca. Va con import() del desplegable, que ya lo carga HeaderIsland: la
  // guía no paga otra carga.
  useEffect(() => {
    let alive = true
    // Sin respuesta no se sabe si sigue habiendo sesión: el CSS deja de esconder «Entrar».
    const forget = () => document.documentElement.removeAttribute('data-member')
    const load = () =>
      getMe()
        .then(async (data) => {
          if (!data) return forget()
          void import('../theme-picker/picker-ui').then((ui) => ui.applyPremium(data))
          if (!alive || !data.signedIn) return
          const loaded = await import('./AccountButton')
          if (alive && loaded.isMember(data)) {
            setShown({ Button: loaded.AccountButton, member: data })
          }
        })
        .catch(forget)
    void load()
    const stop = subscribe(load)
    return () => {
      alive = false
      stop()
    }
  }, [])

  if (shown) return <shown.Button member={shown.member} />
  if (mode === 'beta') return null
  return (
    // Un <a> normal a propósito: `next/link` en este trozo compartido costaba bytes en todas las
    // páginas, y /entrar es dinámica, así que la navegación completa no pierde nada.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className="acct-in" href="/entrar">
      {signInLabel}
    </a>
  )
}
