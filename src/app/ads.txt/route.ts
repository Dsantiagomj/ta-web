import { loadAdsSettings } from '@/lib/ads/load'
import { adsTxt } from '@/lib/ads/networks'

// /ads.txt: los vendedores autorizados, de las redes activas de «Publicidad» (el panel). Se
// calcula en cada petición, desde la caché que caduca al guardar el global (src/lib/ads/load.ts);
// la CDN lo guarda cinco minutos como mucho.
export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  return new Response(adsTxt(await loadAdsSettings()), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  })
}
