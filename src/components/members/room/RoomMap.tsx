'use client'

import { useState, useSyncExternalStore } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { resolveTheme, type Theme } from '@/lib/theme/theme'

const src = (theme: Theme, width: number) => `/img/cuenta/sala-${theme}-${width}.avif`

function onThemeChange(change: () => void) {
  const watch = new MutationObserver(change)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => watch.disconnect()
}

/** El tema que pinta la página ahora; en el servidor, el de las cookies. */
export const useRoomTheme = (initial: Theme, premium: boolean): Theme =>
  useSyncExternalStore(
    onThemeChange,
    () => resolveTheme(document.documentElement.getAttribute('data-theme'), { premium }),
    () => initial,
  )

/**
 * El dibujo de la sala: el merkasako del tema. Al cambiar de tema, la sala nueva barre a la vieja en
 * cuanto termina de llegar, y la vieja se va después.
 */
export function RoomMap({ theme }: { theme: Theme }) {
  const [maps, setMaps] = useState<{ now: Theme; before: Theme | null }>({
    now: theme,
    before: null,
  })
  const [loaded, setLoaded] = useState<readonly Theme[]>([])
  const arrived = (one: Theme) =>
    setLoaded((before) => (before.includes(one) ? before : [...before, one]))
  // Un tema nuevo se anota al pintar: así la sala vieja sigue debajo desde el primer momento.
  if (maps.now !== theme) setMaps({ now: theme, before: maps.now })
  const shown = maps.before ? [maps.before, maps.now] : [maps.now]
  return shown.map((one) => {
    const entering = maps.before !== null && one === maps.now
    return (
      <StaticImg
        key={one}
        className="mb-room__map"
        data-enter={entering ? (loaded.includes(one) ? 'go' : 'wait') : undefined}
        src={src(one, 1910)}
        srcSet={`${src(one, 1000)} 1000w, ${src(one, 1910)} 1910w`}
        sizes="(min-width: 64rem) 110vw, 160vw"
        width={1910}
        height={905}
        fetchPriority="high"
        // La del servidor puede llegar antes que React, y entonces no hay `load` que oír.
        ref={(image) => {
          if (image?.complete && image.naturalWidth > 0) arrived(one)
        }}
        onLoad={() => arrived(one)}
        onAnimationEnd={() => setMaps({ now: theme, before: null })}
      />
    )
  })
}
