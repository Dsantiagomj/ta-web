'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { Emblem } from '@/components/brand/Emblem'
import { appearanceStrings } from '@/components/members/perfil/appearance-strings'
import { themeNames, themeShortNames } from '@/components/theme-picker/strings'
import { pageAppearance, useAppearance } from '@/components/theme-picker/use-appearance'
import type { SignOutChoice } from '@/lib/progress-sync/signout'
import { isCharacterHead } from '@/lib/site/character-head'
import { FREE_THEMES, type ModePreference } from '@/lib/theme/theme'

import { accountStrings as s } from './account-strings'
import { StaticImg } from './StaticImg'

// El botón de cuenta de la cabecera (AUTH-10; DESIGN.md, Header account button): el avatar con
// su menú. Lo carga `AccountSlot` solo cuando /api/me dijo que hay sesión y le pasa la cuenta,
// así que aquí no hay `fetch` de la cuenta ni «Entrar»: quien no ha entrado nunca descarga este
// módulo. No importa nada de `src/lib/members`: solo conoce la forma de la respuesta.
// El menú (decidido el 2026-12-12 con el prototipo menu-cuenta): quién juega (la imagen, el
// nombre y el personaje con su servidor), Apariencia (con sesión, el engranaje de la cabecera se
// esconde y vive aquí), «Mi cuenta» y «Cerrar sesión». Nada de Premium mientras está en pausa.

/** Un personaje de la cuenta, tal como lo manda /api/me. */
type Character = { name: string; isDefault: boolean; breedId: number | null; server: string | null }

export type Member = {
  signedIn: true
  name: string
  avatar: string | null
  profiles?: unknown
}

/** Si la respuesta de /api/me es la de un miembro con la forma que el botón sabe pintar. */
export function isMember(value: unknown): value is Member {
  if (typeof value !== 'object' || value === null) return false
  const data = value as Record<string, unknown>
  return data.signedIn === true && typeof data.name === 'string'
}

/** El personaje principal ya creado (con clase); sin él, `null`. */
function mainCharacter(member: Member): Character | null {
  if (!Array.isArray(member.profiles)) return null
  const characters = (member.profiles as Partial<Character>[]).filter(
    (p): p is Character => typeof p?.name === 'string' && typeof p.breedId === 'number',
  )
  return characters.find((p) => p.isDefault) ?? characters[0] ?? null
}

function Avatar({ member, size }: { member: Member; size: 'sm' | 'lg' }) {
  const head = isCharacterHead(member.avatar)
  return (
    <span className={head ? `acct-av acct-av--${size} acct-av--head` : `acct-av acct-av--${size}`}>
      {member.avatar ? (
        // La cabeza del personaje, la imagen subida o la del proveedor: ni next/image ni tamaños.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={member.avatar} alt="" referrerPolicy="no-referrer" />
      ) : (
        <Emblem variant="simple" size={size === 'lg' ? 32 : 22} />
      )}
    </span>
  )
}

const MODE_OPTIONS = ['light', 'dark', 'system'] as const satisfies readonly ModePreference[]

/** El dibujo de cada modo en el control segmentado. */
const MODE_ICONS: Record<ModePreference, ReactNode> = {
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  dark: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  system: (
    <>
      <rect x="3" y="4" width="18" height="12.5" rx="2" />
      <path d="M8.5 20.5h7M12 16.5v4" />
    </>
  ),
}

/** Apariencia dentro del menú: el modo («Sistema» incluido) y los cinco temas. */
function MenuAppearance() {
  const id = useId()
  const [start] = useState(pageAppearance)
  const { mode, theme, shown, pickMode, pickTheme } = useAppearance(start.mode, start.theme)
  return (
    <div className="acct-ap">
      <p className="acct-ap__h">{s.appearance}</p>
      <fieldset className="acct-seg">
        <legend className="sr-only">{s.modeLegend}</legend>
        {MODE_OPTIONS.map((option) => (
          <label key={option} className="acct-seg__opt">
            <input
              type="radio"
              name={`${id}-mode`}
              checked={mode === option}
              onChange={() => pickMode(option)}
            />
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              {MODE_ICONS[option]}
            </svg>
            {appearanceStrings.modes[option]}
          </label>
        ))}
      </fieldset>
      <fieldset className="acct-themes">
        <legend className="sr-only">{s.themeLegend}</legend>
        {FREE_THEMES.map((option) => (
          <label key={option} className="acct-theme">
            <input
              type="radio"
              name={`${id}-theme`}
              checked={theme === option}
              aria-label={themeNames[option]}
              onChange={() => pickTheme(option)}
            />
            <span className="tp-sw" data-theme={option} data-mode={shown} aria-hidden="true">
              <Emblem size={20} />
            </span>
            <span className="acct-theme__name" aria-hidden="true">
              {themeShortNames[option]}
            </span>
          </label>
        ))}
      </fieldset>
    </div>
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

  const character = mainCharacter(member)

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
        aria-label={s.label(member.name)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar member={member} size="sm" />
        <svg className="acct-btn__chev" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="acct-menu" id={menuId} role="dialog" aria-label={s.label(member.name)}>
          <div className="acct-menu__who">
            <Avatar member={member} size="lg" />
            <div>
              <p className="acct-menu__name">{member.name}</p>
              <p className="acct-menu__char">
                {character ? s.character(character.name, character.server) : s.noCharacter}
              </p>
            </div>
          </div>
          {!character && (
            <Link className="acct-first" href="/cuenta/bienvenida" prefetch={false}>
              <StaticImg
                className="acct-first__torre"
                src="/img/inicio/torre-pregunta-172.webp"
                width={56}
                height={56}
              />
              <span className="acct-first__text">
                <b>{s.createCharacter}</b>
                <span>{s.createCharacterHint}</span>
              </span>
            </Link>
          )}
          <MenuAppearance />
          <hr className="acct-menu__rule" />
          <Link className="acct-menu__row" href="/cuenta" prefetch={false}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <circle cx="12" cy="8.5" r="4" />
              <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
            </svg>
            {s.myAccount}
          </Link>
          <button type="button" className="acct-menu__row" onClick={signOut}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M14 4.5h3.5A2.5 2.5 0 0 1 20 7v10a2.5 2.5 0 0 1-2.5 2.5H14" />
              <path d="M10 8l-4 4 4 4M6 12h9.5" />
            </svg>
            {s.signOut}
          </button>
          {signOutFailed && (
            <p role="status" className="acct-menu__char">
              {s.signOutFailed}
            </p>
          )}
        </div>
      )}
      {overlay}
    </div>
  )
}
