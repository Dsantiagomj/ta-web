'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { Emblem } from '@/components/brand/Emblem'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { modeName, themePickerStrings } from '@/components/theme-picker/strings'
import type { SignOutChoice } from '@/lib/progress-sync/signout'
import { isCharacterHead } from '@/lib/site/character-head'
import { type Mode, resolveMode } from '@/lib/theme/theme'

import { accountStrings as s } from './account-strings'
import { StaticImg } from './StaticImg'

// El botón de cuenta de la cabecera (AUTH-10; DESIGN.md, Header account button): el avatar con
// su menú. Lo carga `AccountSlot` solo cuando /api/me dijo que hay sesión y le pasa la cuenta,
// así que aquí no hay `fetch` de la cuenta ni «Entrar»: quien no ha entrado nunca descarga este
// módulo. No importa nada de `src/lib/members`: solo conoce la forma de la respuesta.
// El menú (decidido el 2026-12-12 con el prototipo menu-cuenta): quién juega (la imagen, el
// nombre y el personaje con su servidor), el modo, «Mi cuenta» y «Cerrar sesión». Con sesión el
// engranaje de la cabecera se esconde: el modo vuelve aquí (2026-12-13) con el interruptor de
// huevos de siempre, y el tema vive en Mi cuenta (Perfil). Con Premium (2026-12-17, prototipo
// premium-bloqueos) el avatar de la cabecera lleva un aro y el menú una fila con el plan.

/** Un personaje de la cuenta, tal como lo manda /api/me. */
type Character = { name: string; isDefault: boolean; breedId: number | null; server: string | null }

export type Member = {
  signedIn: true
  name: string
  avatar: string | null
  /** El plan, tal como lo manda /api/me; sin él o con otro valor, gratis. */
  plan?: unknown
  profiles?: unknown
}

/** Si la cuenta es Premium. Copia mínima de la regla de `src/lib/members` (presupuesto de JS). */
const isPremium = (member: Member) => member.plan === 'premium'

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

const modeNow = (): Mode => resolveMode(document.documentElement.getAttribute('data-mode'))

/** «Modo», el modo de ahora con su huevo y el interruptor de la cabecera. */
function ModeRow() {
  const [mode, setMode] = useState(modeNow)

  // Sincroniza con el <html>: el interruptor cambia data-mode y el nombre lo sigue.
  useEffect(() => {
    const observer = new MutationObserver(() => setMode(modeNow()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] })
    return () => observer.disconnect()
  }, [])

  return (
    <div className="tp-mode acct-mode">
      <div className="tp-mode__t">
        <b>{themePickerStrings.mode}</b>
        <span>{modeName(mode)}</span>
      </div>
      <ModeToggle initialMode={mode} />
    </div>
  )
}

function Avatar({ member, size, ring }: { member: Member; size: 'sm' | 'lg'; ring?: boolean }) {
  const head = isCharacterHead(member.avatar)
  const classes = ['acct-av', `acct-av--${size}`]
  if (head) classes.push('acct-av--head')
  if (ring) classes.push('acct-av--ring')
  return (
    <span className={classes.join(' ')}>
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
        <Avatar member={member} size="sm" ring={isPremium(member)} />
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
            // Un <a> normal, como «Mi cuenta»: /cuenta no lleva anuncios (src/lib/ads/ads.ts), y
            // con `next/link` los scripts de anuncios de esta página seguirían allí.
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a className="acct-first" href="/cuenta/bienvenida">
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
            </a>
          )}
          <hr className="acct-menu__rule" />
          {/* Navegación completa, como «Mi cuenta»: /cuenta no lleva anuncios. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            className={
              isPremium(member)
                ? 'acct-menu__row acct-menu__row--plan acct-menu__row--prem'
                : 'acct-menu__row acct-menu__row--plan'
            }
            href="/cuenta/suscripcion"
            // Sin esto el lector de pantalla junta las dos frases: «Cuenta gratisVer Premium».
            aria-label={isPremium(member) ? undefined : s.plan.freeLabel}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.9l-5.25 2.8 1-5.85L3.5 9.7l5.9-.9L12 3.5z" />
            </svg>
            {isPremium(member) ? s.plan.premium : s.plan.free}
            {!isPremium(member) && <span className="acct-menu__more">{s.plan.offer}</span>}
          </a>
          <ModeRow />
          {/* Navegación completa a propósito: ver «Crea tu personaje». */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="acct-menu__row" href="/cuenta">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <circle cx="12" cy="8.5" r="4" />
              <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
            </svg>
            {s.myAccount}
          </a>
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
