import type { Metadata } from 'next'

import { PremiumPage } from '@/components/premium/PremiumPage'
import { premiumStrings } from '@/components/premium/premium-strings'
import { giftOpen } from '@/lib/members/gift'
import { freeSessionLimit } from '@/lib/members/session-limit-config'
import { indexMetadata } from '@/lib/site-copy/metadata'

import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'
import { loadSiteSettings } from '../../site-data'

// La misma página para todos: se genera una vez y la CDN la guarda; se regenera cada hora como
// mucho (así la línea del regalo de Navidad se quita sola) o al guardar los ajustes del sitio. Nunca lee la sesión ni los derechos (la prueba
// member-viewer-isr lo vigila). Es de captura opcional por la misma razón que los índices: el
// build no tiene base de datos y el menú la lee (src/app/(frontend)/index-route.ts).
export const revalidate = 3600

export const generateStaticParams = noStaticIndex

// Se comparte y está en el sitemap: los mismos metadatos que un índice, con textos propios.
export async function generateMetadata(): Promise<Metadata> {
  return indexMetadata('/premium', premiumStrings.seo, await loadSiteSettings())
}

export default async function PremiumRoute({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  const settings = await loadSiteSettings()
  return (
    <PremiumPage
      discordUrl={settings.socials.discord.url}
      freeDevices={freeSessionLimit(process.env)}
      gift={giftOpen(process.env, new Date())}
    />
  )
}
