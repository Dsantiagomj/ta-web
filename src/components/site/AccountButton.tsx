'use client'

import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react'

import { useUnread } from '@/components/board/news'
import { prepareSignOut } from '@/components/progress-sync/prepareSignOut'
import { useDue } from '@/components/trades/use-news'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import { prepareToast, showToast } from '@/components/ui/toast'
import { safeStorage } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  type Characters,
  onCharacterChange,
  PICK_CHARACTER_EVENT,
  readCharacters,
} from '@/lib/checklists/progress/character'
import { OFFLINE_CHANGED_EVENT } from '@/lib/offline/device'
import type { OfflineSnapshot } from '@/lib/offline/start'
import { offlineStrings } from '@/lib/offline/strings'
import type { SwitchOutcome } from '@/lib/progress-sync/switch'
import { apiFetch } from '@/lib/site/api-fetch'
import { onDemand } from '@/lib/site/on-demand'

import { isPremium, type Member } from './account-member'
import { accountStrings as s } from './account-strings'
import { Avatar } from './Avatar'
import { characterStrings as cs } from './character-strings'
import { useAccountStart } from './use-account-start'
import { useNotices } from './use-notices'
import { usePageSlots } from './use-page-slots'

export { isMember } from './account-member'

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
// así que mide lo mismo con dos personajes que con cien (2026-12-22). Desde el 2026-12-25 el menú va
// por grupos (prototipo navegacion, AU-31): tu actividad, tus herramientas y mi cuenta.

/** El menú, en su trozo: en casi ninguna visita se abre. */
const menu = onDemand(() => import('./AccountMenu').then((m) => m.AccountMenu))

export function AccountButton({ member }: { member: Member }) {
  const [open, setOpen] = useState(false)
  const [Menu, setMenu] = useState(() => menu.now)
  const [signOutFailed, setSignOutFailed] = useState(false)
  // Lo que la sincronización pinta en la página: el diálogo de importar y su aviso (PROG-6).
  const [overlay, setOverlay] = useState<ReactNode>(null)
  const [characters, setCharacters] = useState<Characters | null>(null)
  const [switching, setSwitching] = useState(false)
  // Avisos de guías (PREM-13): Torre cambió una guía guardada después de la última visita. Lo dice
  // /api/me, y lo corrige la lista de guardadas si esta página la pide.
  const [listed, setListed] = useState<boolean>()
  const updated = listed ?? member.saved?.updated ?? false
  // Respuestas sin leer en el tablero (C1): lo dijo /api/me, y cambia al leerlas en esta página o
  // cuando llega algo.
  const replied = useUnread(member.board?.unread ?? 0)
  // Intercambios sin leer o por contestar (C2).
  const due = useDue(member.trades)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  // Deja en la página la región del aviso, que usan todas las islas con sesión.
  useEffect(() => prepareToast(), [])

  useAccountStart(member, characters, setOverlay, setCharacters)
  const slots = usePageSlots(member)
  const notices = useNotices(member)

  // La lista de guías guardadas la publica src/lib/offline/start.ts con un evento; sin lista
  // nueva (aún sin llegar o sin red) el punto se queda como estaba.
  useEffect(() => {
    const onChange = (event: Event) => {
      const saved = (event as CustomEvent<OfflineSnapshot | undefined>).detail?.saved
      if (saved) setListed(saved.some((guide) => guide.updated === true))
    }
    window.addEventListener(OFFLINE_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(OFFLINE_CHANGED_EVENT, onChange)
  }, [])

  // El personaje cambió, en esta pestaña o en otra.
  useEffect(() => onCharacterChange(() => setCharacters(readCharacters(safeStorage))), [])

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

  const shown = open && Menu !== undefined
  const active = activeCharacter(characters)
  // Sin imagen subida, la cara del personaje activo; si no tiene clase, la de siempre.
  const avatar = member.avatarUploaded !== true && active?.head ? active.head : member.avatar

  async function toggleMenu() {
    setOpen(!open)
    if (open || Menu) return
    try {
      const loaded = await menu.load()
      setMenu(() => loaded)
    } catch {
      setOpen(false)
      showToast(s.menuFailed)
    }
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
          replied && s.replied,
          due && s.traded,
          updated && offlineStrings.updatedLabel,
        ]
          .filter(Boolean)
          .join('. ')}
        aria-haspopup="dialog"
        aria-expanded={shown}
        aria-controls={shown ? menuId : undefined}
        onPointerEnter={menu.prepare}
        onFocus={menu.prepare}
        onClick={() => void toggleMenu()}
      >
        <Avatar src={avatar} size="sm" ring={isPremium(member)} />
        {(updated || replied || due) && <span className="acct-dot" />}
        <ChevronIcon className="acct-btn__chev" />
      </button>
      {open && Menu && (
        <Menu
          member={member}
          id={menuId}
          avatar={avatar}
          characters={characters}
          switching={switching}
          replied={replied}
          due={due}
          updated={updated}
          signOutFailed={signOutFailed}
          onPick={(id) => void pick(id)}
          onSignOut={() => void signOut()}
        />
      )}
      {overlay}
      {slots}
      {notices}
    </div>
  )
}
