import { type MouseEventHandler, type ReactNode, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { forgetWay } from '@/components/board/way-back'
import { cardArt, placeArt, type SceneArt } from '@/components/home/scene-art'
import { SceneImg } from '@/components/home/SceneImg'
import { LockIcon } from '@/components/members/row-icons'
import { ModeToggle } from '@/components/mode-toggle/ModeToggle'
import { modeName, themePickerStrings } from '@/components/theme-picker/strings'
import { useTradeNews } from '@/components/trades/use-news'
import { forgetWay as forgetTradesWay } from '@/components/trades/way-back'
import { safeStorage } from '@/lib/browser-storage/storage'
import { activeCharacter, type Characters } from '@/lib/checklists/progress/character'
import { offlineStrings } from '@/lib/offline/strings'
import { readResume, type ResumeEntry } from '@/lib/resume/record'
import { characterFigure } from '@/lib/site/character-head'
import { type Mode, resolveMode } from '@/lib/theme/theme'

import { BOARD, BOARD_REPLIES, TRADES, TRADES_MINE } from './account-links'
import { isPremium, mainCharacter, type Member } from './account-member'
import { accountMenuStrings as s } from './account-menu-strings'
import { accountStrings } from './account-strings'
import { ActiveCharacterRow, CharacterFaces, CharacterPicker } from './CharacterPicker'
import { ResumeCard } from './ResumeCard'
import { StaticImg } from './StaticImg'

const modeNow = (): Mode => resolveMode(document.documentElement.getAttribute('data-mode'))

/** «Modo», el modo de ahora y el interruptor de huevos. */
function ModeRow() {
  const [mode, setMode] = useState(modeNow)

  // Sincroniza con el <html>: el interruptor cambia data-mode y el nombre lo sigue.
  useEffect(() => {
    const observer = new MutationObserver(() => setMode(modeNow()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] })
    return () => observer.disconnect()
  }, [])

  return (
    <div className="acct-row acct-mode">
      <span>
        <b>{themePickerStrings.mode}</b> <span>{modeName(mode)}</span>
      </span>
      <ModeToggle initialMode={mode} />
    </div>
  )
}

/** Los trazos de cada fila. */
const ICONS = {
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

/**
 * Un sitio del miembro, con su dibujo y lo que le espera allí. Un <a> normal, como las filas: la
 * navegación completa deja atrás los scripts de anuncios de esta página, que /cuenta no lleva
 * (src/lib/ads/ads.ts).
 */
function Place({
  art,
  text,
  href,
  onClick,
  children,
}: {
  art: SceneArt
  text: string
  href: string
  onClick?: MouseEventHandler
  children?: ReactNode
}) {
  return (
    <li>
      <a className="acct-place" href={href} onClick={onClick}>
        <SceneImg art={art} />
        <span>
          <b>{text}</b>
          {children}
        </span>
      </a>
    </li>
  )
}

// Lo que va tras el nombre empieza con un espacio: sin él, el lector de pantalla lo une con él
// («TableroTe respondieron»).

/** Lo que espera al miembro en un sitio, con palabras y con su punto. */
const News = ({ text }: { text: string }) => (
  <>
    {' '}
    <small className="acct-place__new">{text}</small>
  </>
)

/** El candado de una herramienta de Premium, para una cuenta gratis. */
const Lock = () => (
  <>
    {' '}
    <small>
      <LockIcon />
      {s.premium}
    </small>
  </>
)

/** «Seguir donde ibas» (PREM-8): lo último del personaje activo, leído al abrir la escena. */
function Resume({ activeId }: { activeId: string | null }) {
  const [last] = useState<{ entry: ResumeEntry | null; now: number }>(() => ({
    entry: readResume(safeStorage, activeId),
    now: Date.now(),
  }))
  return last.entry && <ResumeCard entry={last.entry} now={last.now} />
}

/**
 * La escena de la cuenta (docs/agents/design/accounts.md, Header account button), en espejo: quién
 * eres y tus filas quedan debajo de tu cara. La abre y la cierra scenes/scenes-ui.ts, que quita y
 * pone `hidden`; el botón monta una nueva cada vez que se abre, así que empieza siempre en el menú
 * y no en la lista de personajes.
 */
export function AccountMenu({
  member,
  id,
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
  // En el centro, la lista de personajes en lugar de los sitios.
  const [picking, setPicking] = useState(false)
  const active = activeCharacter(characters)
  const premium = isPremium(member)
  const turns = useTradeNews(member.trades)?.turns ?? 0
  const changeRow = useRef<HTMLButtonElement>(null)
  const character = mainCharacter(member)
  const many = (characters?.list.length ?? 0) > 1
  const who = active
    ? s.character(active.name, active.server)
    : character
      ? s.character(character.name, character.server)
      : s.noCharacter
  const figure = characterFigure(active?.head ?? null)

  function back() {
    // Ya mismo: hasta que se pinta, el centro sigue inerte y no recibe el foco.
    flushSync(() => setPicking(false))
    changeRow.current?.focus()
  }

  return (
    <div
      className="panel acct-menu"
      data-picking={picking || undefined}
      id={id}
      hidden
      role="dialog"
      aria-label={accountStrings.label(member.name)}
    >
      <div className="acct-who">
        <p className="acct-who__name" title={member.name}>
          {member.name}
        </p>
        {many && active && characters ? (
          <>
            <ActiveCharacterRow
              ref={changeRow}
              character={active}
              open={picking}
              onClick={() => (picking ? back() : setPicking(true))}
            />
            <CharacterFaces
              characters={characters}
              busy={switching}
              onPick={onPick}
              onMore={() => setPicking(true)}
            />
          </>
        ) : (
          <p className="acct-who__char" title={who}>
            {who}
          </p>
        )}
      </div>
      <div className="acct-fig" aria-hidden="true">
        <SceneImg art={placeArt('paso-1')} sizes="100vw" className="acct-fig__place" />
        {figure && (
          // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
          <img key={figure} className="acct-fig__who" src={figure} alt="" />
        )}
      </div>
      <div className="acct-mid">
        <div className="acct-mid__main" inert={picking}>
          {premium && <Resume key={active?.id} activeId={active?.id ?? null} />}
          {!character && (
            // Un <a> normal, como «Resumen y ajustes»: /cuenta no lleva anuncios (src/lib/ads/ads.ts), y
            // con `next/link` los scripts de anuncios de esta página seguirían allí.
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a className="acct-first" href="/cuenta/bienvenida">
              <StaticImg src="/img/inicio/torre-pregunta-172.webp" width={86} height={86} />
              <span>
                <b>{s.createCharacter}</b> <span>{s.createCharacterHint}</span>
              </span>
            </a>
          )}
          <ul className="acct-places" role="list">
            {member.board && (
              <Place
                art={cardArt('board')}
                text={s.board}
                href={replied ? BOARD_REPLIES : BOARD}
                onClick={forgetWay}
              >
                {replied && <News text={s.replied} />}
              </Place>
            )}
            {member.trades && (
              <Place
                art={cardArt('trades')}
                text={s.trades}
                href={due ? TRADES_MINE : TRADES}
                onClick={forgetTradesWay}
              >
                {due && <News text={turns > 0 ? s.yourTurn : s.news} />}
              </Place>
            )}
            <Place art={cardArt('planner')} text={s.planner} href="/planificador">
              {!premium && <Lock />}
            </Place>
            <Place art={cardArt('world')} text={offlineStrings.menuRow} href="/guardadas">
              {!premium && <Lock />}
              {updated && <News text={s.updated} />}
            </Place>
          </ul>
        </div>
        {many && characters && (
          <CharacterPicker
            characters={characters}
            open={picking}
            busy={switching}
            onPick={(picked) => {
              back()
              onPick(picked)
            }}
            onBack={back}
          />
        )}
      </div>
      <ul className="acct-rows" role="list">
        <li>
          {/* Navegación completa, como los sitios. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="acct-row" href="/cuenta">
            <Icon name="account" />
            {s.summary}
          </a>
        </li>
        <li>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            className="acct-row"
            data-premium={premium || undefined}
            href="/cuenta/suscripcion"
            aria-label={premium ? undefined : s.plan.freeLabel}
          >
            <Icon name="plan" />
            {premium ? s.plan.premium : s.plan.free}
            {!premium && (
              <>
                {' '}
                <span className="acct-row__more">{s.plan.offer}</span>
              </>
            )}
          </a>
        </li>
        <li>
          <ModeRow />
        </li>
        <li>
          <button type="button" className="acct-row" onClick={onSignOut}>
            <Icon name="signOut" />
            {s.signOut}
          </button>
          {signOutFailed && (
            <p role="status" className="acct-row__failed">
              {s.signOutFailed}
            </p>
          )}
        </li>
      </ul>
    </div>
  )
}
