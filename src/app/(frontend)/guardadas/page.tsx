import type { Metadata } from 'next'

import '@/components/members/members.css'
import { PremiumLock } from '@/components/members/premium/PremiumLock'
import { SavedGuidesIsland } from '@/components/offline/SavedGuidesIsland'
import { offlineUiStrings } from '@/components/offline/offline-strings'
import { requireMember } from '@/lib/members/require-member'

// Guías guardadas (PREM-14; DESIGN.md, Saved guides): por petición, sin indexar y 404 con las
// cuentas apagadas (requireMember). Con Premium, la lista y el interruptor del dispositivo viven
// en la isla; gratis o con el Premium terminado, el candado en lugar de la lista.
export const dynamic = 'force-dynamic'

const s = offlineUiStrings.page

export const metadata: Metadata = {
  title: s.title,
  robots: { index: false, follow: false },
}

export default async function GuardadasPage() {
  const account = await requireMember('/guardadas')
  return (
    <main id="contenido" className="mb-frame sv-page">
      <header className="mb-head">
        <p className="mb-eyebrow">{s.eyebrow}</p>
        <h1 className="mb-title">{s.title}</h1>
        <p className="mb-lead">{s.lead}</p>
      </header>
      {account.plan === 'premium' ? (
        <SavedGuidesIsland />
      ) : (
        <>
          {account.plan === 'lapsed' && (
            <p className="mb-note mb-note--warning">
              <strong>{s.lapsedTitle}</strong>
              <span>{s.lapsedBody}</span>
            </p>
          )}
          <PremiumLock variant="slot">
            <strong>{s.lockTitle}.</strong> {s.lockBody}
          </PremiumLock>
        </>
      )}
    </main>
  )
}
