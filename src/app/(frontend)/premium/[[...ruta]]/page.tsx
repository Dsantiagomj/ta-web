import type { Metadata } from 'next'

import { PremiumPage } from '@/components/premium/PremiumPage'
import { freeSessionLimit } from '@/lib/members/session-limit-config'

import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'
import { loadSiteSettings } from '../../site-data'

// La misma página para todos: se genera una vez y la CDN la guarda; se regenera cada día como
// mucho o al guardar los ajustes del sitio. Nunca lee la sesión ni los derechos (la prueba
// member-viewer-isr lo vigila). Es de captura opcional por la misma razón que los índices: el
// build no tiene base de datos y el menú la lee (src/app/(frontend)/index-route.ts).
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

export const metadata: Metadata = { title: 'Premium' }

export default async function PremiumRoute({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  const settings = await loadSiteSettings()
  return (
    <PremiumPage
      discordUrl={settings.socials.discord.url}
      freeDevices={freeSessionLimit(process.env)}
    />
  )
}
