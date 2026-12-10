'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'

import { Emblem } from '@/components/brand/Emblem'

import { accountStrings as s } from './account-strings'

// El botón de cuenta de la cabecera (AUTH-10; DESIGN.md, Header account button). La página es
// la misma para todos (ISR), así que el servidor siempre pinta «Entrar»; al cargar, la isla
// pide /api/me con `fetch` (sin el cliente de Better Auth: las guías no cargan más JavaScript)
// y, si hay sesión, cambia el enlace por el avatar con su menú. Este módulo no importa nada de
// `src/lib/members`: solo conoce la forma de la respuesta.

type Plan = keyof typeof s.plans

type Member = {
  signedIn: true
  name: string
  email: string
  avatar: string | null
  premium: boolean
  plan: Plan
}

function isMember(value: unknown): value is Member {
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

/** La respuesta de /api/me si es un miembro; cualquier otra cosa (sin sesión, error) es nada. */
async function loadMember(): Promise<Member | null> {
  try {
    const response = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
    if (!response.ok) return null
    const data: unknown = await response.json()
    return isMember(data) ? data : null
  } catch {
    return null
  }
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

export function AccountButton() {
  const [member, setMember] = useState<Member | null>(null)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  // Sincroniza con el servidor, fuera de React: pide /api/me una vez al montar.
  useEffect(() => {
    let active = true
    void loadMember().then((found) => {
      if (active) setMember(found)
    })
    return () => {
      active = false
    }
  }, [])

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

  if (!member) {
    return (
      // Sin prefetch: /entrar y /cuenta son dinámicas y no merece la pena pedirlas por si acaso.
      <Link className="acct-in" href="/entrar" prefetch={false}>
        {s.signIn}
      </Link>
    )
  }

  const upsell = member.plan === 'premium' ? null : s.upsell[member.plan]

  async function signOut() {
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
        </div>
      )}
    </div>
  )
}
