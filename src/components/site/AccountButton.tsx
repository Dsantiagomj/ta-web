'use client'

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

import { useUnread } from '@/components/board/news'
import { prepareSignOut } from '@/components/progress-sync/prepareSignOut'
import { useDue } from '@/components/trades/use-news'
import { prepareToast, showToast } from '@/components/ui/toast'
import { safeStorage } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  type Characters,
  onCharacterChange,
  PICK_CHARACTER_EVENT,
  type PickCharacter,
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
import { closeScene, loadScenes } from './scenes/load'
import { useAccountStart } from './use-account-start'
import { useNotices } from './use-notices'
import { usePageSlots } from './use-page-slots'

export { isMember } from './account-member'

// El botón de cuenta de la cabecera (AUTH-10; DESIGN.md, Header account button): el avatar con
// su menú. Lo carga `AccountSlot` solo cuando /api/me dijo que hay sesión y le pasa la cuenta,
// así que aquí no hay `fetch` de la cuenta ni «Entrar»: quien no ha entrado nunca descarga este
// módulo. No importa nada de `src/lib/members`: solo conoce la forma de la respuesta.
// Al pulsarlo abre bajo la barra la escena de la cuenta (`AccountMenu`), como las secciones: quién
// juega, sus sitios, el modo, la cuenta y «Cerrar sesión». Con sesión el engranaje de la cabecera
// se esconde: el modo está en la escena y el tema, en Mi cuenta (Perfil).
// Con varios personajes (PREM-1) el activo decide de quién es el progreso de este navegador, y este
// botón hace el cambio también cuando lo pide una checklist (PICK_CHARACTER_EVENT). Sin imagen
// subida, el avatar es la cabeza del activo.

/** El menú, en su trozo: en casi ninguna visita se abre. */
const menu = onDemand(() => import('./AccountMenu').then((m) => m.AccountMenu))

const MENU_ID = 'menu-cuenta'

export function AccountButton({ member }: { member: Member }) {
  // Cada vez que se abre, un menú nuevo; al cerrarse se queda, oculto, hasta que acaba de irse.
  const [times, setTimes] = useState(0)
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
  const button = useRef<HTMLButtonElement>(null)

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

  const active = activeCharacter(characters)
  // Sin imagen subida, la cara del personaje activo; si no tiene clase, la de siempre.
  const avatar = member.avatarUploaded !== true && active?.head ? active.head : member.avatar

  async function toggleMenu() {
    if (button.current?.getAttribute('aria-expanded') === 'true') return closeScene()
    try {
      const [ui, loaded] = await Promise.all([loadScenes(), menu.load()])
      flushSync(() => {
        setMenu(() => loaded)
        setTimes((n) => n + 1)
      })
      if (button.current) ui.toggle(button.current)
    } catch {
      showToast(s.menuFailed)
    }
  }

  async function pick(id: string) {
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
  const onPickEvent = useEffectEvent((id: string, done: () => void) => void pick(id).then(done))
  useEffect(() => {
    const onPick = (event: Event) => {
      const { id, done } = (event as CustomEvent<PickCharacter | undefined>).detail ?? {}
      if (typeof id !== 'string') return
      event.preventDefault()
      onPickEvent(id, () => done?.())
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
    <div className="acct">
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
        // scenes/scenes-ui.ts lo cambia al abrir y cerrar la escena.
        aria-expanded={false}
        aria-controls={MENU_ID}
        data-opens="cuenta"
        onPointerEnter={menu.prepare}
        onFocus={menu.prepare}
        onClick={() => void toggleMenu()}
      >
        <Avatar src={avatar} ring={isPremium(member)} />
        {(updated || replied || due) && <span className="acct-dot" />}
      </button>
      {times > 0 && Menu && (
        <Menu
          key={times}
          member={member}
          id={MENU_ID}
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
