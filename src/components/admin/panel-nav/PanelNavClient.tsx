'use client'

import { useConfig } from '@payloadcms/ui'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'

import {
  isActivePath,
  type NavFold,
  type NavLink,
  type NavNode,
  type PanelNavModel,
} from '@/lib/admin/panel-nav'

import { navStrings } from '@/lib/admin/nav-strings'
import { PANEL_FOLDS_KEY } from '@/lib/browser-storage/panel-keys'
import { localStore, readText, writeText } from '@/lib/browser-storage/storage'

import { NavIcon } from './icons'

// El menú del panel (S1): los grupos de PanelNavModel con sus pliegues. Los pliegues se
// abren y cierran con una animación de altura (CSS en _panel-nav.scss, que respeta
// «reducir movimiento») y recuerdan cómo los dejó cada cuenta en este navegador.

/** Lo guardado tal cual (un texto, para que React compare por valor); `{}` si no se puede leer. */
const readStored = (): string => readText(localStore(), PANEL_FOLDS_KEY) ?? '{}'

const subscribeStored = (notify: () => void) => {
  window.addEventListener('storage', notify)
  return () => window.removeEventListener('storage', notify)
}

/** Los pliegues que Torre abrió o cerró a mano en otra visita; vacío si no hay o no se leen. */
function parseFolds(raw: string): Record<string, boolean> {
  try {
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

/** Sin almacenamiento el menú funciona igual: solo olvida los pliegues al recargar. */
function rememberFold(id: string, open: boolean) {
  const folds = { ...parseFolds(readStored()), [id]: open }
  writeText(localStore(), PANEL_FOLDS_KEY, JSON.stringify(folds))
}

export function PanelNavClient({
  model,
  children,
}: {
  model: PanelNavModel
  /** Lo que va al final del pie: el botón de salir de Payload. */
  children?: ReactNode
}) {
  const {
    config: {
      routes: { admin },
    },
  } = useConfig()
  const pathname = usePathname() ?? ''
  // Lo guardado de otras visitas: el servidor no lo ve, así que al hidratar vale `{}`.
  const stored = parseFolds(useSyncExternalStore(subscribeStored, readStored, () => '{}'))
  const [ready, setReady] = useState(false)

  const hrefOf = (link: NavLink) => `${admin}${link.path}`
  const isActive = (link: NavLink) => isActivePath(pathname, hrefOf(link), link.exact)
  const inside = (fold: NavFold) => fold.items.some(isActive)
  const folds = [...model.main.flatMap((section) => section.nodes), ...model.footer].filter(
    (node): node is NavFold => node.type === 'fold',
  )

  // Lo decidido en esta visita manda sobre lo guardado, y lo guardado sobre «está dentro».
  // Al llegar a una página de un pliegue, se abre aunque estuviera cerrado: Torre ve dónde está.
  const [decided, setDecided] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(folds.filter(inside).map((fold) => [fold.id, true])),
  )
  const [seenPath, setSeenPath] = useState(pathname)
  if (seenPath !== pathname) {
    setSeenPath(pathname)
    setDecided((current) => ({
      ...current,
      ...Object.fromEntries(folds.filter(inside).map((fold) => [fold.id, true])),
    }))
  }
  const isOpen = (fold: NavFold) => decided[fold.id] ?? stored[fold.id] ?? inside(fold)

  // Las transiciones empiezan tras el primer pintado: así un pliegue que se abre al leer lo
  // guardado no se anima al cargar la página.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  const toggle = (fold: NavFold) => {
    const next = !isOpen(fold)
    setDecided((current) => ({ ...current, [fold.id]: next }))
    rememberFold(fold.id, next)
  }

  const renderLink = (link: NavLink, sub = false) => {
    const active = isActive(link)
    return (
      <Link
        key={link.id}
        className={`ta-nav__item${sub ? ' ta-nav__item--sub' : ''}`}
        href={hrefOf(link)}
        prefetch={false}
        aria-current={active ? 'page' : undefined}
      >
        {link.icon && <NavIcon name={link.icon} />}
        <span className="ta-nav__label">{link.label}</span>
        {link.badge ? (
          <>
            <span className="ta-nav__badge" aria-hidden="true">
              {link.badge}
            </span>
            <span className="ta-sr-only">{navStrings.commentsPending(link.badge)}</span>
          </>
        ) : null}
      </Link>
    )
  }

  const renderFold = (fold: NavFold) => {
    const open = isOpen(fold)
    const panelId = `ta-nav-fold-${fold.id}`
    return (
      <div key={fold.id} className="ta-nav__fold" data-open={open ? 'true' : 'false'}>
        <button
          type="button"
          className="ta-nav__item ta-nav__summary"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => toggle(fold)}
        >
          <NavIcon name={fold.icon} />
          <span className="ta-nav__label">{fold.label}</span>
          <span className="ta-nav__chevron" aria-hidden="true" />
        </button>
        <div className="ta-nav__panel" id={panelId} inert={!open}>
          <div className="ta-nav__panel-inner">
            {fold.note && <p className="ta-nav__note">{fold.note}</p>}
            <div className="ta-nav__sub">{fold.items.map((item) => renderLink(item, true))}</div>
          </div>
        </div>
      </div>
    )
  }

  const renderNode = (node: NavNode) => (node.type === 'fold' ? renderFold(node) : renderLink(node))

  return (
    <div className={`ta-nav__body${ready ? ' ta-nav__body--ready' : ''}`}>
      <div className="ta-nav__main">
        {model.main.map((section) => (
          <div
            key={section.id}
            className="ta-nav__section"
            role={section.label ? 'group' : undefined}
            aria-labelledby={section.label ? `ta-nav-k-${section.id}` : undefined}
          >
            {section.label && (
              <p className="ta-nav__k" id={`ta-nav-k-${section.id}`}>
                {section.label}
              </p>
            )}
            {section.nodes.map(renderNode)}
          </div>
        ))}
      </div>
      <div className="ta-nav__foot">
        {model.footer.map(renderNode)}
        {children}
      </div>
    </div>
  )
}
