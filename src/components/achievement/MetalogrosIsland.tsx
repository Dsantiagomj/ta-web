'use client'

import { useEffect } from 'react'

/** Los gestos que piden el código: antes de tocar una zona ya pasó alguno. */
const GESTURES = ['pointermove', 'pointerdown', 'focusin', 'keydown', 'scroll'] as const
/** Un enlace a una zona de esta página, sin tecla para abrirlo en otra pestaña. */
const zoneLink = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey
    ? null
    : (event.target as Element).closest<HTMLElement>('a[data-zone][href^="#"]')

/**
 * La isla del índice de metalogros: el mapa, la zona abierta, el buscador y el nivel. No pinta nada:
 * da comportamiento al HTML del servidor. Su código (metalogros-live.ts) no va con la página, que se
 * ve entera sin él: llega con el primer gesto o si ya hay una zona, un nivel o algo escrito.
 */
export function MetalogrosIsland() {
  // Sincroniza con el DOM que pintó el servidor: el mapa, la lista y la URL.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.wm')
    if (!root) return
    const listening = new AbortController()
    let stop: (() => void) | undefined
    let loading = false
    let clicked: HTMLElement | null = null

    const load = () => {
      if (loading) return
      loading = true
      import('./metalogros-live').then(
        ({ startMetalogros }) => {
          if (listening.signal.aborted) return
          listening.abort()
          stop = startMetalogros(root)
          clicked?.click()
        },
        // Sin red, el gesto siguiente lo vuelve a pedir.
        () => (loading = false),
      )
    }
    const { signal } = listening
    for (const gesture of GESTURES) addEventListener(gesture, load, { signal, passive: true })
    // La zona tocada antes de que llegue el código se abre cuando llega.
    root.addEventListener(
      'click',
      (event) => {
        clicked = zoneLink(event)
        if (!clicked) return
        event.preventDefault()
        load()
      },
      { signal },
    )
    const filled = [...root.querySelectorAll('input')].some((input) =>
      input.type === 'radio' ? input.checked && input.value : input.value,
    )
    if (location.hash.length > 1 || filled) load()

    return () => {
      listening.abort()
      stop?.()
    }
  }, [])
  return null
}
