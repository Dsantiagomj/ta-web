'use client'

import { lazy, Suspense, type ComponentProps } from 'react'

import type { PlannerBoot } from './PlannerBoot'

// La isla del planificador, en su propio archivo: Next manda a cada visita todo el código de
// cliente que la página importe, lo pinte o no, y sin Premium no hay nada que arrancar. Sin
// `next/dynamic`, que suma 2 KB.
const Boot = lazy(() => import('./PlannerBoot'))

export const MemberPlanner = (props: ComponentProps<typeof PlannerBoot>) => (
  <Suspense>
    <Boot {...props} />
  </Suspense>
)
