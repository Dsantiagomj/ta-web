'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { membersStrings } from './members-strings'

/** La pestaña activa: la ruta exacta, o una hija (/cuenta/personaje/…); /cuenta solo ella. */
export function activeTab(pathname: string): string {
  const tabs = membersStrings.tabs
  const hit = tabs.find((t) => t.href !== '/cuenta' && pathname.startsWith(t.href))
  return hit ? hit.href : tabs[0].href
}

/**
 * Las pestañas de /cuenta. Son enlaces de verdad (cada una es una ruta, con su propio
 * servidor y su atrás del navegador), no un tablist: `aria-current="page"` marca la activa.
 * Un solo indicador absoluto se desliza entre pestañas con `transform` y `width`.
 */
export function AccountTabs() {
  const pathname = usePathname()
  const active = activeTab(pathname)
  const listRef = useRef<HTMLUListElement>(null)
  const [indicator, setIndicator] = useState<{ x: number; w: number } | null>(null)

  // Sincroniza el indicador con el DOM medido (pestaña activa) y con el resize de la ventana.
  useLayoutEffect(() => {
    const measure = () => {
      const el = listRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
      if (el) setIndicator({ x: el.offsetLeft, w: el.offsetWidth })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [active])

  return (
    <nav className="mb-tabs" aria-label={membersStrings.tabsLabel}>
      <ul className="mb-tabs__list" ref={listRef}>
        {indicator && (
          <li
            className="mb-tabs__indicator"
            aria-hidden="true"
            style={{ '--mb-x': `${indicator.x}px`, '--mb-w': `${indicator.w}px` } as CSSProperties}
          />
        )}
        {membersStrings.tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              className="mb-tabs__tab"
              aria-current={tab.href === active ? 'page' : undefined}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
