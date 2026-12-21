'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react'

import { Emblem } from '@/components/brand/Emblem'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { modeName, themePickerStrings } from '@/components/theme-picker/strings'
import {
  CHARACTER_KEY,
  activeCharacter,
  readCharacters,
  type Characters,
  PICK_CHARACTER_EVENT,
} from '@/lib/checklists/progress/character'
import type { NotesIsland } from '@/components/game/notes/NotesIsland'
import { OFFLINE_CHANGED_EVENT, hasOfflineState } from '@/lib/offline/device'
import type { OfflineSnapshot } from '@/lib/offline/start'
import { offlineStrings } from '@/lib/offline/strings'
import type { SignOutChoice } from '@/lib/progress-sync/signout'
import type { SwitchOutcome } from '@/lib/progress-sync/switch'
import { RESUME_KEY, readResume, type ResumeEntry } from '@/lib/resume/record'
import { isCharacterHead } from '@/lib/site/character-head'
import { type Mode, resolveMode } from '@/lib/theme/theme'

import { accountStrings as s } from './account-strings'
import { characterStrings as cs } from './character-strings'
import { ResumeCard } from './ResumeCard'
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
// Con varios personajes (PREM-1, prototipo selector-personaje), «Personaje activo» elige de quién
// es el progreso de este navegador, y este botón hace el cambio también cuando lo pide una
// checklist (PICK_CHARACTER_EVENT). Sin imagen subida, el avatar es la cabeza del activo.

/** Un personaje de la cuenta, tal como lo manda /api/me. */
type Character = { name: string; isDefault: boolean; breedId: number | null; server: string | null }

export type Member = {
  signedIn: true
  name: string
  avatar: string | null
  /** El plan, tal como lo manda /api/me; sin él o con otro valor, gratis. */
  plan?: unknown
  /** Si `avatar` es una imagen subida: entonces no se cambia por la cabeza del personaje. */
  avatarUploaded?: unknown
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

/** Cuánto se ve el aviso del cambio de personaje. */
const NOTICE_MS = 4000

/** localStorage, o un almacén vacío si el navegador no lo deja leer. */
function safeLocalStorage(): Pick<Storage, 'getItem'> {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null }
  }
}

const LOCK_PATH = (
  <>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </>
)

/**
 * «Personaje activo»: un grupo de radios, el activo con su marca. Un personaje de solo ver lleva
 * el candado con su aviso al pasar o enfocar, y se puede elegir igual (para verlo).
 */
function CharacterList({
  characters,
  busy,
  onPick,
}: {
  characters: Characters
  busy: boolean
  onPick: (id: string) => void
}) {
  const titleId = useId()
  const list = useRef<HTMLDivElement>(null)

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
    const at = all.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    event.preventDefault()
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? all.length - 1
          : (at + (event.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length
    all[next]?.focus()
  }

  return (
    <div className="acct-chars">
      <p className="acct-chars__h" id={titleId}>
        {cs.title}
      </p>
      <div
        ref={list}
        className="acct-chars__list"
        role="radiogroup"
        aria-labelledby={titleId}
        aria-busy={busy}
        onKeyDown={onKeyDown}
      >
        {characters.list.map((c) => {
          const on = c.id === characters.active
          const tip = `${titleId}-${c.id}`
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-describedby={c.readOnly ? tip : undefined}
              tabIndex={on ? 0 : -1}
              className="acct-char"
              onClick={() => onPick(c.id)}
            >
              <span className="acct-char__face">
                {c.head ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.head} alt="" width={64} height={64} />
                ) : (
                  c.name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="acct-char__x">
                <b title={c.name}>{c.name}</b>
                {c.server && <small>{c.server}</small>}
              </span>
              {c.readOnly && (
                <span className="acct-char__lock">
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    {LOCK_PATH}
                  </svg>
                  <span className="acct-char__tip" role="tooltip" id={tip}>
                    {cs.locked}
                  </span>
                </span>
              )}
              <span className="acct-char__tick" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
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

function Avatar({ src, size, ring }: { src: string | null; size: 'sm' | 'lg'; ring?: boolean }) {
  const head = isCharacterHead(src)
  const classes = ['acct-av', `acct-av--${size}`]
  if (head) classes.push('acct-av--head')
  if (ring) classes.push('acct-av--ring')
  return (
    <span className={classes.join(' ')}>
      {src ? (
        // La cabeza del personaje, la imagen subida o la del proveedor: ni next/image ni tamaños.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" referrerPolicy="no-referrer" />
      ) : (
        <Emblem variant="simple" size={size === 'lg' ? 32 : 22} />
      )}
    </span>
  )
}

/** Borra las copias sin conexión de este dispositivo al cerrar sesión (PREM-14). */
function forgetOfflineCopies(): Promise<void> {
  return import('@/lib/offline/start').then((m) => m.forgetThisDevice()).catch(() => {})
}

export function AccountButton({ member }: { member: Member }) {
  const [open, setOpen] = useState(false)
  const [signOutFailed, setSignOutFailed] = useState(false)
  // Lo que la sincronización pinta en la página: el diálogo de importar y su aviso (PROG-6).
  const [overlay, setOverlay] = useState<ReactNode>(null)
  const [characters, setCharacters] = useState<Characters | null>(null)
  // Ya se sabe qué personaje está activo: antes, las notas pedirían las de otro.
  const [synced, setSynced] = useState(false)
  // Las notas de la guía abierta (PREM-12): su módulo solo baja si la página tiene el hueco.
  const [notes, setNotes] = useState<{ Island: typeof NotesIsland; mount: HTMLElement } | null>(
    null,
  )
  const [notice, setNotice] = useState<string | null>(null)
  const [switching, setSwitching] = useState(false)
  // «Guardar» en la cabecera de la guía (PREM-14): su trozo baja solo si la página tiene el hueco.
  // Se busca otra vez en cada ruta (`pathname`): con `next/link` la cabecera no se vuelve a montar.
  const [save, setSave] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Encima del juego» en la guía (PREM-5) y en la checklist (checklist-encima): solo con
  // Premium, y su trozo baja solo si la página tiene el hueco. Como `save`, se busca en cada ruta.
  const [gameOverlay, setGameOverlay] = useState<{ path: string; node: ReactNode } | null>(null)
  // Avisos de guías (PREM-13): Torre cambió una guía guardada después de la última visita.
  const [updated, setUpdated] = useState(false)
  // «Seguir donde ibas» (PREM-8): lo último del personaje activo, leído al abrir el menú.
  const [resume, setResume] = useState<{ entry: ResumeEntry; now: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const pathname = usePathname()

  // Sincroniza el progreso del navegador con la cuenta (PROG-5), un sistema fuera de React: el
  // botón solo existe con sesión, así que al montarse pide el trozo de la sincronización y la
  // arranca. Sin sesión o con las cuentas apagadas ese código no se baja.
  useEffect(() => {
    void import('@/lib/progress-sync/start')
      .then((m) => m.startProgressSync(member, setOverlay))
      .then(() => {
        setCharacters(readCharacters(safeLocalStorage()))
        setSynced(true)
      })
    // Las guías sin conexión (PREM-14): con Premium baja las copias; sin él, borra las que queden.
    if (member.plan === 'premium' || hasOfflineState()) {
      void import('@/lib/offline/start').then((m) => m.startOffline(member))
    }
  }, [member])

  // Las notas en los pasos (PREM-12): la guía ISR deja un hueco `[data-notes]` y este botón,
  // que solo existe con sesión, trae la isla. Así una visita sin cuenta no baja nada de notas.
  // El botón vive en el layout y sigue montado al navegar: el hueco se busca en cada página.
  useEffect(() => {
    const mount = document.querySelector<HTMLElement>('[data-notes]')
    if (!mount) return
    let alive = true
    void import('@/components/game/notes/NotesIsland').then((m) => {
      if (alive) setNotes({ Island: m.NotesIsland, mount })
    })
    return () => {
      alive = false
    }
  }, [pathname])

  // Premium: las misiones se marcan como hechas en toda la web (QUEST-1..3). La isla solo se
  // baja aquí, con sesión Premium: a los demás no les cuesta nada.
  useEffect(() => {
    if (isPremium(member)) {
      void import('@/components/game/quest-done-island').then((m) => m.startQuestDone())
      // PREM-8: apunta lo último que toca el personaje, para «Seguir donde ibas».
      void import('@/components/game/resume-island').then((m) => m.startResume())
      // «Mi equipo» (PREM-9): lo que hicieron tus otros personajes. Su trozo decide si hay 2 o
      // más personajes; con uno no pinta nada.
      void import('@/components/game/team-island').then((m) => m.startTeam())
    }
  }, [member])

  // La lista de guías guardadas la publica src/lib/offline/start.ts con un evento; sin lista
  // nueva (aún sin llegar o sin red) el punto se queda como estaba.
  useEffect(() => {
    const onChange = (event: Event) => {
      const saved = (event as CustomEvent<OfflineSnapshot | undefined>).detail?.saved
      if (saved) setUpdated(saved.some((guide) => guide.updated))
    }
    window.addEventListener(OFFLINE_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(OFFLINE_CHANGED_EVENT, onChange)
  }, [])

  // Otra pestaña cambió de personaje, o lo hizo esta (switch.ts avisa con `storage`).
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === CHARACTER_KEY || event.key === null) {
        setCharacters(readCharacters(safeLocalStorage()))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // El aviso del cambio de personaje se va solo.
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  // Sincroniza con el DOM de la página: busca el hueco «Guardar» que pinta QuestHeader y baja su trozo.
  useEffect(() => {
    const slot = document.querySelector<HTMLElement>('[data-save-guide]')
    if (!slot) return
    let alive = true
    void import('@/components/offline/SaveGuide').then((m) => {
      if (alive) {
        setSave({ path: pathname, node: <m.SaveGuidePortal slot={slot} plan={member.plan} /> })
      }
    })
    return () => {
      alive = false
    }
  }, [pathname, member.plan])

  // «Encima del juego»: el hueco de la cabecera de la guía o el de la franja de la checklist y,
  // con Premium, el botón. El título sale del h1 de la página.
  useEffect(() => {
    if (!isPremium(member)) return
    const guide = document.querySelector<HTMLElement>('[data-overlay-guide]')
    const checklist = document.querySelector<HTMLElement>('[data-overlay-checklist]')
    const slot = guide ?? checklist
    if (!slot) return
    let alive = true
    void import('@/components/game/overlay/OverlayPortal').then((m) => {
      if (!alive) return
      const title = document.querySelector('h1')?.textContent ?? ''
      const node =
        slot === guide ? (
          <m.OverlayPortal slot={slot} title={title} />
        ) : (
          <m.ChecklistOverlayPortal slot={slot} title={title} />
        )
      setGameOverlay({ path: pathname, node })
    })
    return () => {
      alive = false
    }
  }, [pathname, member])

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
  const active = activeCharacter(characters)
  const many = (characters?.list.length ?? 0) > 1
  const who = active
    ? s.character(active.name, active.server)
    : character
      ? s.character(character.name, character.server)
      : s.noCharacter
  // Sin imagen subida, la cara del personaje activo; si no tiene clase, la de siempre.
  const avatar = member.avatarUploaded !== true && active?.head ? active.head : member.avatar

  /** Al abrir el menú se lee lo último del personaje activo, que escribe la isla de PREM-8. */
  function toggleMenu() {
    if (!open && isPremium(member)) {
      const entry = readResume(safeLocalStorage(), active?.id ?? null)
      setResume(entry ? { entry, now: Date.now() } : null)
    }
    setOpen(!open)
  }

  async function pick(id: string) {
    setOpen(false)
    if (switching || id === active?.id) return
    setSwitching(true)
    const outcome: SwitchOutcome = await import('@/lib/progress-sync/switch').then(
      (m) => m.switchCharacter(id),
      () => 'failed' as const,
    )
    setSwitching(false)
    const next = readCharacters(safeLocalStorage())
    setCharacters(next)
    const name = activeCharacter(next)?.name ?? ''
    if (outcome === 'ok') setNotice(cs.switched(name))
    else if (outcome !== 'same') setNotice(cs[outcome])
  }

  // Una checklist pide cambiar de personaje: lo atiende este botón, que es quien sincroniza.
  const onPickEvent = useEffectEvent((id: string) => void pick(id))
  useEffect(() => {
    const onPick = (event: Event) => {
      const id = (event as CustomEvent<{ id?: unknown }>).detail?.id
      if (typeof id !== 'string') return
      event.preventDefault()
      onPickEvent(id)
    }
    window.addEventListener(PICK_CHARACTER_EVENT, onPick)
    return () => window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
  }, [])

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
    // Lo último que tocó cada personaje (PREM-8) es de la cuenta, como el progreso.
    try {
      window.localStorage.removeItem(RESUME_KEY)
    } catch {
      // Sin acceso al almacenamiento no hay nada que borrar.
    }
    // Las copias sin conexión son de la cuenta: no se quedan en el dispositivo (PREM-14). Si
    // borrarlas falla (el almacenamiento bloqueado), se sale igual.
    await forgetOfflineCopies()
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
        aria-label={
          updated ? `${s.label(member.name)}. ${offlineStrings.updatedLabel}` : s.label(member.name)
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggleMenu}
      >
        <Avatar src={avatar} size="sm" ring={isPremium(member)} />
        {updated && <span className="acct-dot" />}
        <svg className="acct-btn__chev" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="acct-menu" id={menuId} role="dialog" aria-label={s.label(member.name)}>
          <div className="acct-menu__who">
            <Avatar src={avatar} size="lg" />
            <div>
              <p className="acct-menu__name" title={member.name}>
                {member.name}
              </p>
              <p className="acct-menu__char" title={who}>
                {who}
              </p>
            </div>
          </div>
          {resume && isPremium(member) && <ResumeCard entry={resume.entry} now={resume.now} />}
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
          {many && characters && (
            <>
              <hr className="acct-menu__rule" />
              <CharacterList
                characters={characters}
                busy={switching}
                onPick={(id) => void pick(id)}
              />
            </>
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
          {/* Navegación completa, como «Mi cuenta». */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="acct-menu__row" href="/guardadas">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z" />
            </svg>
            {offlineStrings.menuRow}
            {updated && (
              <span
                className="acct-menu__dot"
                role="img"
                aria-label={offlineStrings.updatedLabel}
              />
            )}
          </a>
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
      {notes && synced && notes.mount.isConnected && (
        <notes.Island
          key={pathname}
          guideId={Number(notes.mount.dataset.notes)}
          mount={notes.mount}
          character={activeCharacter(characters)}
        />
      )}
      {notice && (
        <p className="acct-toast" role="status">
          {notice}
        </p>
      )}
      {save?.path === pathname && save.node}
      {gameOverlay?.path === pathname && gameOverlay.node}
    </div>
  )
}
