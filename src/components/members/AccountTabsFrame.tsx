'use client'

import { useState, type ReactNode } from 'react'

import { AccountPanelSkeleton } from '@/components/ui/PageSkeletons'

import { AccountTabs } from './AccountTabs'

/**
 * Las pestañas de /cuenta y su panel. Mientras una pestaña está pendiente (next/link), el panel
 * pasa a su esqueleto (SA-08, DESIGN.md, Components: Skeleton). Lo decide el cliente y no un
 * loading.tsx: con un límite de Suspense el servidor ya habría contestado 200 antes de que la
 * pestaña pidiera la sesión, y la redirección a /entrar dejaría de ser un 307.
 */
export function AccountTabsFrame({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState(false)
  return (
    <>
      <AccountTabs onPending={setPending} />
      {pending ? <AccountPanelSkeleton /> : children}
    </>
  )
}
