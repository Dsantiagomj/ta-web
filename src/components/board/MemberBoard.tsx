'use client'

import { lazy, Suspense, type ComponentProps } from 'react'

import type { BoardPage } from './BoardPage'

// El tablero de verdad, en su propio archivo: Next manda a cada visita todo el código de cliente que
// la página importe, lo pinte o no, y a quien no tiene cuenta /tablero solo le enseña qué es
// (src/components/community). El servidor lo pinta igual, y sus estilos van en la página. Sin
// `next/dynamic`: suma 2 KB, y /tablero va pegada a su tope (tests/e2e/cuentas-tablero.spec.ts).
const Page = lazy(() => import('./BoardPage'))

export const MemberBoard = (props: ComponentProps<typeof BoardPage>) => (
  <Suspense>
    <Page {...props} />
  </Suspense>
)
