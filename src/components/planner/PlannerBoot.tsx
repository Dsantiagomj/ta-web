'use client'

import { useEffect, useRef } from 'react'

import type { PlannerData } from '@/lib/planner/types'

import { startPlanner } from './planner-island'

/**
 * Arranca la isla del Planificador con los datos que el servidor le da a un miembro con Premium
 * y deja el hueco donde dibuja la ruta. Se carga con MemberPlanner, solo en la página de Premium: a
 * los demás no les llega ni este código ni los datos.
 */
export function PlannerBoot({
  data,
  characters,
}: {
  data: PlannerData
  /** Los personajes de quien pidió la página (sus ids). */
  characters: string[]
}) {
  const out = useRef<HTMLDivElement>(null)
  // Sincroniza con el DOM fuera de React: la isla pinta la ruta y escucha el progreso.
  useEffect(() => {
    const root = out.current?.closest<HTMLElement>('[data-plan-root]')
    return root ? startPlanner(root, data, characters) : undefined
  }, [data, characters])
  return <div ref={out} data-plan-out="" />
}

export default PlannerBoot
