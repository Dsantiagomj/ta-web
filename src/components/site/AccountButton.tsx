'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

import { Emblem } from '@/components/brand/Emblem'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { modeName, themePickerStrings } from '@/components/theme-picker/strings'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import { prepareToast, showToast } from '@/components/ui/toast'
import { safeStorage } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  onCharacterChange,
  readCharacters,
  type Characters,
  PICK_CHARACTER_EVENT,
} from '@/lib/checklists/progress/character'
import { prepareSignOut } from '@/components/progress-sync/prepareSignOut'
import { useUnread } from '@/components/board/news'
import { useNews } from '@/components/board/use-news'
import { forgetWay } from '@/components/board/way-back'
import { useDue, useTradeNews } from '@/components/trades/use-news'
import { forgetWay as forgetTradesWay } from '@/components/trades/way-back'
import type { NotesIsland } from '@/components/game/notes/NotesIsland'
import { OFFLINE_CHANGED_EVENT, hasOfflineState } from '@/lib/offline/device'
import type { OfflineSnapshot } from '@/lib/offline/start'
import { offlineStrings } from '@/lib/offline/strings'
import type { SwitchOutcome } from '@/lib/progress-sync/switch'
import { readResume, type ResumeEntry } from '@/lib/resume/record'
import { apiFetch } from '@/lib/site/api-fetch'
import { isCharacterHead } from '@/lib/site/character-head'
import type { Me, MeProfile } from '@/lib/site/me'
import { type Mode, resolveMode } from '@/lib/theme/theme'

import { accountStrings as s } from './account-strings'
import { ActiveCharacterRow, CharacterPicker } from './CharacterPicker'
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
// checklist (PICK_CHARACTER_EVENT). Sin imagen subida, el avatar es la cabeza del activo. El menú
// enseña solo el activo; la lista (`CharacterPicker`) entra en el mismo panel al pulsar «Cambiar»,
// así que mide lo mismo con dos personajes que con cien (2026-12-22).

type SignedIn = Extract<Me, { signedIn: true }>
/** El miembro, tal como lo manda /api/me: lo que este botón necesita, y el resto si viene. */
export type Member = Pick<SignedIn, 'signedIn' | 'name' | 'avatar' | 'plan' | 'profiles'> &
  Partial<SignedIn>

/** Si la cuenta es Premium. Copia mínima de la regla de `src/lib/members` (presupuesto de JS). */
const isPremium = (member: Member) => member.plan === 'premium'

/** Si la respuesta de /api/me es la de un miembro con la forma que el botón sabe pintar. */
export function isMember(value: unknown): value is Member {
  if (typeof value !== 'object' || value === null) return false
  const data = value as Record<string, unknown>
  return data.signedIn === true && typeof data.name === 'string'
}

/** El personaje principal ya creado (con clase); sin él, `null`. */
function mainCharacter(member: Member): MeProfile | null {
  if (!Array.isArray(member.profiles)) return null
  const characters = member.profiles.filter(
    (p): p is MeProfile & { breedId: number } =>
      typeof p?.name === 'string' && typeof p.breedId === 'number',
  )
  return characters.find((p) => p.isDefault) ?? characters[0] ?? null
}

/** La página del tablero y, con algo sin leer, sus conversaciones (src/components/board/board-url.ts). */
const BOARD = '/tablero'
const BOARD_REPLIES = '/tablero?ver=mios'
/** La página de los intercambios de almas y, con algo por mirar, los propios (components/trades/trades-url.ts). */
const TRADES = '/intercambios'
const TRADES_MINE = '/intercambios?ver=mios'

/** Lo que esperan los avisos en vivo tras cargar la página. */
const LIVE_WAIT_MS = 3000

const modeNow = (): Mode => resolveMode(document.documentElement.getAttribute('data-mode'))

/** «Modo», el modo de ahora con su huevo y el interruptor de la cabecera. */
function ModeRow() {
  const [mode, setMode] = useState(modeNow)

  // Deja en la página la región del aviso, que usan todas las islas con sesión.
  useEffect(() => prepareToast(), [])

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

export function AccountButton({ member }: { member: Member }) {
  const [open, setOpen] = useState(false)
  const [signOutFailed, setSignOutFailed] = useState(false)
  // Lo que la sincronización pinta en la página: el diálogo de importar y su aviso (PROG-6).
  const [overlay, setOverlay] = useState<ReactNode>(null)
  const [characters, setCharacters] = useState<Characters | null>(null)
  // Las notas de la guía abierta (PREM-12): su módulo solo baja si la página tiene el hueco.
  const [notes, setNotes] = useState<{ Island: typeof NotesIsland; mount: HTMLElement } | null>(
    null,
  )
  const [switching, setSwitching] = useState(false)
  // Dentro del menú abierto, la lista de personajes en lugar del menú.
  const [picking, setPicking] = useState(false)
  // «Guardar» en la cabecera de la guía (PREM-14): su trozo baja solo si la página tiene el hueco.
  // Se busca otra vez en cada ruta (`pathname`): con `next/link` la cabecera no se vuelve a montar.
  const [save, setSave] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Encima del juego» en la guía (PREM-5) y en la checklist (checklist-encima): solo con
  // Premium, y su trozo baja solo si la página tiene el hueco. Como `save`, se busca en cada ruta.
  const [gameOverlay, setGameOverlay] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Buscar gente» en los pasos y en las guías (C1): su trozo baja solo con el tablero encendido y
  // si la página tiene el hueco. Como `save`, se busca en cada ruta.
  const [board, setBoard] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Bruma te respondió» (C1): la última respuesta sin leer, en cualquier página menos el tablero.
  const [reply, setReply] = useState<ReactNode>(null)
  // «Cambiar almas» en la lista del Ocre (C2): como `board`, con los intercambios encendidos.
  const [trades, setTrades] = useState<{ path: string; node: ReactNode } | null>(null)
  // «Bruma aceptó tu oferta» (C2): en cualquier página menos la de los intercambios.
  const [traded, setTraded] = useState<ReactNode>(null)
  // Avisos de guías (PREM-13): Torre cambió una guía guardada después de la última visita.
  const [updated, setUpdated] = useState(false)
  // Respuestas sin leer en el tablero (C1): lo dijo /api/me, y cambia al leerlas en esta página o
  // cuando llega algo.
  const replied = useUnread(member.board?.unread ?? 0)
  // Intercambios sin leer o por contestar (C2).
  const due = useDue(member.trades)
  // «Seguir donde ibas» (PREM-8): lo último del personaje activo, leído al abrir el menú.
  const [resume, setResume] = useState<{ entry: ResumeEntry; now: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const changeRow = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const pathname = usePathname()

  // Sincroniza el progreso del navegador con la cuenta (PROG-5), un sistema fuera de React: el
  // botón solo existe con sesión, así que al montarse pide el trozo de la sincronización y la
  // arranca. Sin sesión o con las cuentas apagadas ese código no se baja.
  useEffect(() => {
    void import('@/lib/progress-sync/start')
      .then((m) => m.startProgressSync(member, setOverlay))
      .then(() => setCharacters(readCharacters(safeStorage)))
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

  // El personaje cambió, en esta pestaña o en otra.
  useEffect(() => onCharacterChange(() => setCharacters(readCharacters(safeStorage))), [])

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

  // Sincroniza con el DOM de la página: busca los huecos del tablero, en los pasos de una checklist o
  // en la cabecera de una guía, y baja su trozo. Apagado, /api/me no trae `board` y no se baja nada.
  useEffect(() => {
    const { board } = member
    if (!board || !document.querySelector('[data-board-checklist], [data-board-guide]')) {
      return
    }
    let alive = true
    void import('@/components/board/BoardSlots').then((m) => {
      if (!alive) return
      const node = (
        <m.BoardSlots
          premium={isPremium(member)}
          unread={board.unread}
          profiles={member.profiles}
          levels={board.levels}
        />
      )
      setBoard({ path: pathname, node })
    })
    return () => {
      alive = false
    }
  }, [pathname, member])

  // Sincroniza con el DOM de la página: busca el hueco de los intercambios en la lista del Ocre y baja
  // su trozo. Apagados, /api/me no trae `trades` y no se baja nada.
  useEffect(() => {
    const news = member.trades
    const slot = news && document.querySelector<HTMLElement>('[data-trades]')
    if (!slot) return
    let alive = true
    void import('@/components/trades/TradeSlot').then((m) => {
      if (!alive) return
      const node = <m.TradeSlot slot={slot} premium={isPremium(member)} news={news} />
      setTrades({ path: pathname, node })
    })
    return () => {
      alive = false
    }
  }, [pathname, member])

  // Sincroniza con el servidor: lo que cambia en el tablero y en los intercambios llega sin recargar
  // (C1, C2), por una sola conexión. Su trozo baja solo si el servidor avisa, y con la página ya
  // cargada, para no competir con ella.
  useEffect(() => {
    const { board, trades } = member
    if (!board?.live && !trades?.live) return
    let stop: (() => void) | undefined
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const start = () => {
      timer = setTimeout(async () => {
        // Sin red, la página se queda como sin el canal.
        const parts = await import('@/components/live/parts').catch(() => null)
        if (alive) stop = parts?.startLiveParts(member)
      }, LIVE_WAIT_MS)
    }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => {
      alive = false
      clearTimeout(timer)
      window.removeEventListener('load', start)
      stop?.()
    }
  }, [member])

  // Baja el aviso de lo último sin ver del tablero: solo si hay algo, y no en el propio tablero.
  const { latest, added } = useNews(member.board) ?? {}
  const boarding = pathname === BOARD
  useEffect(() => {
    if (!(latest || added) || boarding) return
    let alive = true
    void import('@/components/board/ReplyNotice').then((m) => {
      if (alive) setReply(<m.ReplyNotice latest={latest} added={added} />)
    })
    return () => {
      alive = false
    }
  }, [latest, added, boarding])

  // Baja el aviso de lo último sin ver de los intercambios, y no en su propia página.
  const trade = useTradeNews(member.trades)?.latest
  const trading = pathname === TRADES
  useEffect(() => {
    if (!trade || trading) return
    let alive = true
    void import('@/components/trades/TradeNotice').then((m) => {
      if (alive) setTraded(<m.TradeNotice latest={trade} />)
    })
    return () => {
      alive = false
    }
  }, [trade, trading])

  // Abierto, un clic fuera lo cierra y Escape lo cierra devolviendo el foco al botón.
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      // La lista de personajes ya usó este Escape para volver al menú.
      if (event.key !== 'Escape' || event.defaultPrevented) return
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
      const entry = readResume(safeStorage, active?.id ?? null)
      setResume(entry ? { entry, now: Date.now() } : null)
    }
    setPicking(false)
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
    const next = readCharacters(safeStorage)
    setCharacters(next)
    const name = activeCharacter(next)?.name ?? ''
    if (outcome === 'ok') showToast(cs.switched(name))
    else if (outcome !== 'same') showToast(cs[outcome])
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

  async function signOut() {
    // Si no se pudo enviar el progreso, no se sale y se dice.
    setSignOutFailed(false)
    const ready = await prepareSignOut(setOverlay)
    if (ready === 'cancelled') return
    if (!ready) return setSignOutFailed(true)
    // Conteste lo que conteste, toda la página cambia de dueño: lo más simple y seguro es recargarla.
    await apiFetch('/api/auth/sign-out', { method: 'POST' })
    window.location.reload()
  }

  return (
    <div className="acct" ref={box}>
      <button
        ref={button}
        type="button"
        className="acct-btn"
        aria-label={[
          s.label(member.name),
          replied && s.board.label,
          due && s.trades.label,
          updated && offlineStrings.updatedLabel,
        ]
          .filter(Boolean)
          .join('. ')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggleMenu}
      >
        <Avatar src={avatar} size="sm" ring={isPremium(member)} />
        {(updated || replied || due) && <span className="acct-dot" />}
        <ChevronIcon className="acct-btn__chev" />
      </button>
      {open && (
        <div
          className="acct-menu"
          data-picking={picking || undefined}
          id={menuId}
          role="dialog"
          aria-label={s.label(member.name)}
        >
          <div className="acct-menu__main" inert={picking}>
            <div className="acct-menu__who">
              <Avatar src={avatar} size="lg" />
              <div>
                <p className="acct-menu__name" title={member.name}>
                  {member.name}
                </p>
                {/* Con varios, el activo se lee en su fila. */}
                {!many && (
                  <p className="acct-menu__char" title={who}>
                    {who}
                  </p>
                )}
              </div>
            </div>
            {many && active && (
              <ActiveCharacterRow
                ref={changeRow}
                character={active}
                onClick={() => setPicking(true)}
              />
            )}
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
            {member.board && (
              // Navegación completa, como «Mi cuenta».
              <a
                className="acct-menu__row"
                href={replied ? BOARD_REPLIES : BOARD}
                onClick={forgetWay}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z" />
                </svg>
                {s.board.row}
                {replied && (
                  <span className="acct-menu__dot" role="img" aria-label={s.board.unread} />
                )}
              </a>
            )}
            {member.trades && (
              <a
                className="acct-menu__row"
                href={due ? TRADES_MINE : TRADES}
                onClick={forgetTradesWay}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M4 8.5h14.5M15 5l3.5 3.5L15 12M20 15.5H5.5M9 12l-3.5 3.5L9 19" />
                </svg>
                {s.trades.row}
                {due && <span className="acct-menu__dot" role="img" aria-label={s.trades.unread} />}
              </a>
            )}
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
          {many && characters && (
            <CharacterPicker
              characters={characters}
              open={picking}
              busy={switching}
              onPick={(id) => void pick(id)}
              onBack={() => {
                // Ya mismo: hasta que se pinta, el menú sigue inerte y no recibe el foco.
                flushSync(() => setPicking(false))
                changeRow.current?.focus()
              }}
            />
          )}
        </div>
      )}
      {overlay}
      {notes && notes.mount.isConnected && (
        <notes.Island
          key={pathname}
          guideId={Number(notes.mount.dataset.notes)}
          mount={notes.mount}
        />
      )}
      {save?.path === pathname && save.node}
      {gameOverlay?.path === pathname && gameOverlay.node}
      {board?.path === pathname && board.node}
      {!boarding && reply}
      {trades?.path === pathname && trades.node}
      {!trading && traded}
    </div>
  )
}
