'use client'

import { lazy, Suspense, type ComponentProps } from 'react'

import type { TradesPage } from './TradesPage'

// Los intercambios de verdad, en su propio archivo, como el tablero (src/components/board/MemberBoard.tsx).
const Page = lazy(() => import('./TradesPage'))

export const MemberTrades = (props: ComponentProps<typeof TradesPage>) => (
  <Suspense>
    <Page {...props} />
  </Suspense>
)
