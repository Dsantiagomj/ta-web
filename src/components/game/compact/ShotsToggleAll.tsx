'use client'

import { useEffect, useState } from 'react'

import { compactStrings } from './strings'

const s = compactStrings.shots

/**
 * «Abrir todas las capturas» del modo compacto: abre o pliega a la vez los <details> de las
 * capturas de los pasos (GuideBlocks, `folded`). Cada uno se sigue abriendo solo sin
 * JavaScript; esta isla solo existe en /compacto, y la página no la pinta si la guía no tiene
 * capturas en los pasos.
 */
export function ShotsToggleAll() {
  const [open, setOpen] = useState(false)

  // Abrir o plegar una a mano cambia el botón: «Plegar» solo cuando están todas abiertas.
  useEffect(() => {
    const sync = () => {
      const all = [...document.querySelectorAll<HTMLDetailsElement>('details[data-shots]')]
      setOpen(all.length > 0 && all.every((fold) => fold.open))
    }
    document.addEventListener('toggle', sync, true)
    return () => document.removeEventListener('toggle', sync, true)
  }, [])

  return (
    <p className="shots-all">
      <button
        type="button"
        onClick={() => {
          const next = !open
          for (const fold of document.querySelectorAll<HTMLDetailsElement>('details[data-shots]')) {
            fold.open = next
          }
          setOpen(next)
        }}
      >
        {open ? s.closeAll : s.openAll}
      </button>
    </p>
  )
}
