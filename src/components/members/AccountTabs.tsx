'use client'

import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { membersStrings } from './members-strings'

/** La pestaña activa: la ruta exacta, o una hija (/cuenta/personaje/…); /cuenta solo ella. */
export function activeTab(pathname: string): string {
  const tabs = membersStrings.tabs
  const hit = tabs.find((t) => t.href !== '/cuenta' && pathname.startsWith(t.href))
  return hit ? hit.href : tabs[0].href
}

/** Lo que queda fuera a cada lado de la fila de pestañas, para desvanecer ese borde. */
type More = 'start' | 'end' | 'both' | undefined

/** El margen que se deja junto a la pestaña activa al traerla a la vista: el del desvanecido. */
const EDGE = 40

/** Avisa mientras su enlace está pendiente: la pestaña pedida aún no ha llegado del servidor. */
function LinkPending({ onPending }: { onPending: (pending: boolean) => void }) {
  const { pending } = useLinkStatus()
  // Sincroniza con la navegación del router de Next: su estado solo se lee dentro del enlace
  // (useLinkStatus) y el panel que pasa a esqueleto está fuera de él.
  useEffect(() => {
    if (!pending) return
    onPending(true)
    return () => onPending(false)
  }, [pending, onPending])
  return null
}

/**
 * Las pestañas de /cuenta. Son enlaces de verdad (cada una es una ruta, con su propio
 * servidor y su atrás del navegador), no un tablist: `aria-current="page"` marca la activa.
 * Un solo indicador absoluto se desliza entre pestañas con `transform` y `width`.
 *
 * En el móvil no caben y la fila se desplaza de lado: el borde que tiene más se desvanece
 * (`data-more`) y la activa se trae a la vista (UX-11). `onPending` sabe si hay una pestaña
 * pendiente, para que el panel pase a su esqueleto (AccountTabsFrame).
 */
export function AccountTabs({ onPending }: { onPending?: (pending: boolean) => void }) {
  const pathname = usePathname()
  const active = activeTab(pathname)
  const listRef = useRef<HTMLUListElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const [indicator, setIndicator] = useState<{ x: number; w: number } | null>(null)
  const [more, setMore] = useState<More>()
  const shown = useRef(false)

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

  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const edges = () => {
      const start = nav.scrollLeft > 1
      const end = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1
      setMore(start && end ? 'both' : start ? 'start' : end ? 'end' : undefined)
    }
    // Solo se desplaza la fila, nunca la página. Al cargar, de golpe; al cambiar de pestaña,
    // con suavidad, salvo con movimiento reducido.
    const tab = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (tab) {
      const box = tab.getBoundingClientRect()
      const frame = nav.getBoundingClientRect()
      const shift =
        box.right > frame.right - EDGE
          ? box.right - frame.right + EDGE
          : box.left < frame.left + EDGE
            ? box.left - frame.left - EDGE
            : 0
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      if (shift)
        nav.scrollTo({
          left: nav.scrollLeft + shift,
          behavior: shown.current && !calm ? 'smooth' : 'instant',
        })
    }
    shown.current = true
    edges()
    nav.addEventListener('scroll', edges, { passive: true })
    window.addEventListener('resize', edges)
    return () => {
      nav.removeEventListener('scroll', edges)
      window.removeEventListener('resize', edges)
    }
  }, [active])

  return (
    <nav ref={navRef} className="mb-tabs" aria-label={membersStrings.tabsLabel} data-more={more}>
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
              {onPending && <LinkPending onPending={onPending} />}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
