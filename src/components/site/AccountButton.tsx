'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { Emblem } from '@/components/brand/Emblem'
import type { SignOutChoice } from '@/lib/progress-sync/signout'

import { accountStrings as s } from './account-strings'

// El botón de cuenta de la cabecera (AUTH-10; DESIGN.md, Header account button): el avatar con
// su menú. Lo carga `AccountSlot` solo cuando /api/me dijo que hay sesión y le pasa la cuenta,
// así que aquí no hay `fetch` de la cuenta ni «Entrar»: quien no ha entrado nunca descarga este
// módulo. No importa nada de `src/lib/members`: solo conoce la forma de la respuesta.

type Plan = keyof typeof s.plans

export type Member = {
  signedIn: true
  name: string
  email: string
  avatar: string | null
  premium: boolean
  plan: Plan
}

/** Si la respuesta de /api/me es la de un miembro con la forma que el botón sabe pintar. */
export function isMember(value: unknown): value is Member {
  if (typeof value !== 'object' || value === null) return false
  const data = value as Record<string, unknown>
  return (
    data.signedIn === true &&
    typeof data.name === 'string' &&
    typeof data.email === 'string' &&
    typeof data.premium === 'boolean' &&
    typeof data.plan === 'string' &&
    data.plan in s.plans
  )
}

function Avatar({ member, size }: { member: Member; size: 'sm' | 'lg' }) {
  return (
    <span className={`acct-av acct-av--${size}`} data-premium={member.premium || undefined}>
      {member.avatar ? (
        // Una imagen del proveedor (Google o Discord): ni next/image ni tamaños, es un avatar.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={member.avatar} alt="" referrerPolicy="no-referrer" />
      ) : (
        <Emblem variant="simple" size={size === 'lg' ? 32 : 22} />
      )}
    </span>
  )
}

export function AccountButton({ member }: { member: Member }) {
  const [open, setOpen] = useState(false)
  const [signOutFailed, setSignOutFailed] = useState(false)
  // Lo que la sincronización pinta en la página: el diálogo de importar y su aviso (PROG-6).
  const [overlay, setOverlay] = useState<ReactNode>(null)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  // Sincroniza el progreso del navegador con la cuenta (PROG-5), un sistema fuera de React: el
  // botón solo existe con sesión, así que al montarse pide el trozo de la sincronización y la
  // arranca. Sin sesión o con las cuentas apagadas ese código no se baja.
  useEffect(() => {
    void import('@/lib/progress-sync/start').then((m) => m.startProgressSync(member, setOverlay))
  }, [member])

  // Abierto, un clic fuera lo cierra y Escape lo cierra devolviendo el foco al botón.
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const upsell = member.plan === 'premium' ? null : s.upsell[member.plan]

  // Con progreso que se dejó fuera de la cuenta, pregunta antes de borrarlo: el diálogo se carga
  // solo entonces y se pinta aquí. Si no carga, no se borra nada.
  function ask() {
    return import('@/components/progress-sync/ImportDialog').then(
      (m) =>
        new Promise<SignOutChoice>((resolve) =>
          setOverlay(
            <m.SignOutDialog
              onChoose={(choice) => {
                setOverlay(null)
                resolve(choice)
              }}
            />,
          ),
        ),
      () => 'cancel' as const,
    )
  }

  async function signOut() {
    // Antes de salir se envía el progreso y se borra el de este navegador (PROG-7); si no se
    // pudo enviar, no se sale y se dice. Sin ese código (no cargó), se sale como siempre.
    setSignOutFailed(false)
    const ready = await import('@/lib/progress-sync/signout').then(
      (m) => m.beforeSignOut({ ask }),
      () => true,
    )
    if (ready === 'cancelled') return
    if (!ready) return setSignOutFailed(true)
    try {
      await fetch('/api/auth/sign-out', { method: 'POST', credentials: 'same-origin' })
    } finally {
      // Toda la página cambia de dueño: lo más simple y seguro es volver a cargarla.
      window.location.reload()
    }
  }

  return (
    <div className="acct" ref={box}>
      <button
        ref={button}
        type="button"
        className="acct-btn"
        aria-label={s.label(member.name, member.premium)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar member={member} size="sm" />
        {member.premium && <span className="acct-tag acct-btn__tag">{s.plans.premium}</span>}
        <svg className="acct-btn__chev" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="acct-menu" id={menuId} role="menu" aria-label={s.label(member.name, false)}>
          <div className="acct-menu__who">
            <Avatar member={member} size="lg" />
            <div>
              <p className="acct-menu__name">{member.name}</p>
              <p className="acct-menu__mail">{member.email}</p>
              <span className="acct-tag" data-plan={member.plan}>
                {s.plans[member.plan]}
              </span>
            </div>
          </div>
          {s.links.map((link) => (
            <Link
              key={link.href}
              role="menuitem"
              className="acct-menu__row"
              href={link.href}
              prefetch={false}
            >
              {link.label}
            </Link>
          ))}
          {upsell && (
            <Link role="menuitem" className="acct-menu__row" href={upsell.href} prefetch={false}>
              {upsell.label}
            </Link>
          )}
          <hr className="acct-menu__rule" />
          <button type="button" role="menuitem" className="acct-menu__row" onClick={signOut}>
            {s.signOut}
          </button>
          {signOutFailed && (
            <p role="status" className="acct-menu__mail">
              {s.signOutFailed}
            </p>
          )}
        </div>
      )}
      {overlay}
    </div>
  )
}
