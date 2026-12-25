import { type MouseEventHandler, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { forgetWay } from '@/components/board/way-back'
import { LockIcon } from '@/components/members/row-icons'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { modeName, themePickerStrings } from '@/components/theme-picker/strings'
import { useTradeNews } from '@/components/trades/use-news'
import { forgetWay as forgetTradesWay } from '@/components/trades/way-back'
import { safeStorage } from '@/lib/browser-storage/storage'
import { activeCharacter, type Characters } from '@/lib/checklists/progress/character'
import { offlineStrings } from '@/lib/offline/strings'
import { readResume, type ResumeEntry } from '@/lib/resume/record'
import { type Mode, resolveMode } from '@/lib/theme/theme'

import { BOARD, BOARD_REPLIES, TRADES, TRADES_MINE } from './account-links'
import { isPremium, mainCharacter, type Member } from './account-member'
import { accountMenuStrings as s } from './account-menu-strings'
import { accountStrings } from './account-strings'
import { Avatar } from './Avatar'
import { ActiveCharacterRow, CharacterPicker } from './CharacterPicker'
import { ResumeCard } from './ResumeCard'
import { StaticImg } from './StaticImg'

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

/** Los trazos de cada fila. */
const ICONS = {
  board:
    'M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z',
  trades: 'M4 8.5h14.5M15 5l3.5 3.5L15 12M20 15.5H5.5M9 12l-3.5 3.5L9 19',
  planner:
    'M6 20.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5',
  saved: 'M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z',
  account: 'M12 12.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5',
  plan: 'M12 3.5l2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.9l-5.25 2.8 1-5.85L3.5 9.7l5.9-.9L12 3.5z',
  signOut: 'M14 4.5h3.5A2.5 2.5 0 0 1 20 7v10a2.5 2.5 0 0 1-2.5 2.5H14M10 8l-4 4 4 4M6 12h9.5',
}

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICONS[name]} />
    </svg>
  )
}

/** Un grupo de filas con su título. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="acct-menu__group" role="group" aria-labelledby={id}>
      <p className="acct-menu__h" id={id}>
        {title}
      </p>
      {children}
    </div>
  )
}

/**
 * Una fila que lleva a otra página. Un <a> normal: la navegación completa deja atrás los scripts de
 * anuncios de esta página, que /cuenta no lleva (src/lib/ads/ads.ts).
 */
function Row({
  icon,
  text,
  href,
  onClick,
  children,
}: {
  icon: keyof typeof ICONS
  text: string
  href: string
  onClick?: MouseEventHandler
  children?: ReactNode
}) {
  return (
    <a className="acct-menu__row" href={href} onClick={onClick}>
      <Icon name={icon} />
      {text}
      {children}
    </a>
  )
}

// Lo que va a la derecha de una fila empieza con un espacio: sin él, el lector de pantalla lo une
// con el texto de la fila («TableroTe respondieron»).

/** Lo que espera al miembro en una fila, con palabras y con su punto. */
function News({ text }: { text: string }) {
  return (
    <>
      {' '}
      <span className="acct-menu__new">{text}</span>
      <span className="acct-menu__dot" aria-hidden="true" />
    </>
  )
}

/** El candado de una herramienta de Premium, para una cuenta gratis. */
function Lock() {
  return (
    <>
      {' '}
      <span className="acct-menu__lock">
        <LockIcon />
        {s.premium}
      </span>
    </>
  )
}

/** «Seguir donde ibas» (PREM-8): lo último del personaje activo, que escribe la isla de PREM-8. */
function lastSeen(member: Member, activeId: string | null) {
  const entry: ResumeEntry | null = isPremium(member) ? readResume(safeStorage, activeId) : null
  return entry ? { entry, now: Date.now() } : null
}

/**
 * El menú abierto. El botón lo monta al abrirlo y lo quita al cerrarlo: por eso empieza siempre en
 * el menú y no en la lista de personajes, y lee entonces lo último del personaje activo.
 */
export function AccountMenu({
  member,
  id,
  avatar,
  characters,
  switching,
  replied,
  due,
  updated,
  signOutFailed,
  onPick,
  onSignOut,
}: {
  member: Member
  id: string
  /** La imagen que enseña el botón: la subida o la cara del personaje activo. */
  avatar: string | null
  characters: Characters | null
  /** Mientras se cambia de personaje. */
  switching: boolean
  /** Lo que espera al miembro: respuestas en el tablero, intercambios y guías guardadas con cambios. */
  replied: boolean
  due: boolean
  updated: boolean
  signOutFailed: boolean
  onPick: (id: string) => void
  onSignOut: () => void
}) {
  // Dentro del menú abierto, la lista de personajes en lugar del menú.
  const [picking, setPicking] = useState(false)
  const active = activeCharacter(characters)
  const premium = isPremium(member)
  const turns = useTradeNews(member.trades)?.turns ?? 0
  const [resume] = useState(() => lastSeen(member, active?.id ?? null))
  const changeRow = useRef<HTMLButtonElement>(null)
  const character = mainCharacter(member)
  const many = (characters?.list.length ?? 0) > 1
  const who = active
    ? s.character(active.name, active.server)
    : character
      ? s.character(character.name, character.server)
      : s.noCharacter

  return (
    <div
      className="acct-menu"
      data-picking={picking || undefined}
      id={id}
      role="dialog"
      aria-label={accountStrings.label(member.name)}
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
          <ActiveCharacterRow ref={changeRow} character={active} onClick={() => setPicking(true)} />
        )}
        {resume && premium && <ResumeCard entry={resume.entry} now={resume.now} />}
        {!character && (
          // Un <a> normal, como «Resumen y ajustes»: /cuenta no lleva anuncios (src/lib/ads/ads.ts), y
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
        {(member.board || member.trades) && (
          <Group title={s.activity}>
            {member.board && (
              <Row
                icon="board"
                text={s.board}
                href={replied ? BOARD_REPLIES : BOARD}
                onClick={forgetWay}
              >
                {replied && <News text={s.replied} />}
              </Row>
            )}
            {member.trades && (
              <Row
                icon="trades"
                text={s.trades}
                href={due ? TRADES_MINE : TRADES}
                onClick={forgetTradesWay}
              >
                {due && <News text={turns > 0 ? s.yourTurn : s.news} />}
              </Row>
            )}
          </Group>
        )}
        <Group title={s.tools}>
          <Row icon="planner" text={s.planner} href="/planificador">
            {!premium && <Lock />}
          </Row>
          <Row icon="saved" text={offlineStrings.menuRow} href="/guardadas">
            {!premium && <Lock />}
            {updated && (
              <span
                className="acct-menu__dot"
                role="img"
                aria-label={offlineStrings.updatedLabel}
              />
            )}
          </Row>
        </Group>
        <Group title={s.account}>
          <Row icon="account" text={s.summary} href="/cuenta" />
          {/* Navegación completa, como las demás filas. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            className={`acct-menu__row acct-menu__row--plan${premium ? ' acct-menu__row--prem' : ''}`}
            href="/cuenta/suscripcion"
            aria-label={premium ? undefined : s.plan.freeLabel}
          >
            <Icon name="plan" />
            {premium ? s.plan.premium : s.plan.free}
            {!premium && (
              <>
                {' '}
                <span className="acct-menu__more">{s.plan.offer}</span>
              </>
            )}
          </a>
          <ModeRow />
          <button type="button" className="acct-menu__row" onClick={onSignOut}>
            <Icon name="signOut" />
            {s.signOut}
          </button>
        </Group>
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
          onPick={onPick}
          onBack={() => {
            // Ya mismo: hasta que se pinta, el menú sigue inerte y no recibe el foco.
            flushSync(() => setPicking(false))
            changeRow.current?.focus()
          }}
        />
      )}
    </div>
  )
}
