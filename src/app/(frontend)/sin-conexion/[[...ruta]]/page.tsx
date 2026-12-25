import type { Metadata } from 'next'

import '@/components/members/members.css'
import { OfflineFallback } from '@/components/offline/OfflineFallback'
import { offlineUiStrings } from '@/components/offline/offline-strings'

import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'

// Sin conexión (PREM-14; DESIGN.md, Saved guides): la página que el service worker sirve sin red
// cuando la que se pidió no está guardada (public/sw.js). ISR como los índices (la cabecera lee
// la base, que el build no tiene: index-route.ts) y sin datos de nadie: la lista de copias la
// lee la isla en el navegador. Sin indexar.
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

const s = offlineUiStrings.fallback

export const metadata: Metadata = {
  title: s.title,
  robots: { index: false, follow: false },
}

export default async function SinConexionPage({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  return (
    <main id="contenido" className="mb-frame sv-page">
      <header className="mb-head">
        <p className="mb-eyebrow">{s.eyebrow}</p>
        <h1 className="mb-title">{s.title}</h1>
        <p className="mb-lead">{s.lead}</p>
      </header>
      <OfflineFallback />
    </main>
  )
}
