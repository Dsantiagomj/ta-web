// Las copias sin conexión de las guías (PREM-14, S25), en las cachés que lee public/sw.js. Solo la
// página escribe aquí; el service worker solo lee. Todo se pide sin cookies (`credentials:
// 'omit'`): una copia es la página pública de la guía, nunca nada de la cuenta.
import { pageAssets, styleAssets, withOfflineStrip, type Asset } from './assets'

/** Los nombres que también usa public/sw.js: si cambian, cambian en los dos. */
export const PAGES_CACHE = 'ta-offline-pages-v1'
export const ASSETS_CACHE = 'ta-offline-assets-v1'

type CacheLike = {
  match(key: string): Promise<Response | undefined>
  put(key: string, response: Response): Promise<void>
  delete(key: string): Promise<boolean>
  keys(): Promise<readonly { url: string }[]>
}

export type CopyDeps = {
  fetch: (url: string, init?: RequestInit) => Promise<Response>
  caches: { open(name: string): Promise<CacheLike>; delete(name: string): Promise<boolean> }
  /** El origen del sitio (`location.origin`). */
  origin: string
}

/** Cuántos archivos se piden a la vez: sin saturar una conexión móvil. */
const PARALLEL = 4

/** La clave de una página guardada: la misma que calcula public/sw.js. */
export function pageKey(origin: string, path: string): string {
  return origin + (new URL(path, origin).pathname.replace(/\/+$/, '') || '/')
}

async function eachLimited<T>(items: T[], run: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const worker = async () => {
    while (next < items.length) await run(items[next++])
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker))
}

/**
 * Un archivo del sitio, o una imagen de otro origen. Media (R2) responde con CORS al sitio desde
 * 2026-12-17: así se sabe si la imagen falló y Chrome cuenta su tamaño real (a una respuesta
 * opaca le suma varios MB en la cuota). Si CORS falla (otro dominio, una caché vieja de la CDN),
 * con `opaque` se guarda opaca, como antes: el worker solo la sirve sin red, en un <img>, y en el
 * peor caso la imagen sale rota, como sin la copia.
 */
async function download(
  asset: Asset,
  deps: CopyDeps,
  { opaque = true } = {},
): Promise<Response | null> {
  const init: RequestInit = { credentials: 'omit' }
  try {
    if (new URL(asset.url).origin !== deps.origin) init.mode = 'cors'
    const response = await deps.fetch(asset.url, init)
    return response.ok ? response : null
  } catch {
    if (init.mode !== 'cors' || !opaque) return null
  }
  try {
    return await deps.fetch(asset.url, { mode: 'no-cors', credentials: 'omit' })
  } catch {
    return null
  }
}

/**
 * Guarda la copia de la página `path` y sus archivos; devuelve las URL de los archivos. Una
 * guía lleva el aviso «Sin conexión»; /sin-conexion, que ya lo dice, no (`strip: false`). Un
 * archivo que falla no impide la copia; si la página no llega, falla sin guardar nada.
 */
export async function saveCopy(
  path: string,
  deps: CopyDeps,
  options: { strip?: boolean } = {},
): Promise<string[]> {
  const key = pageKey(deps.origin, path)
  const response = await deps.fetch(key, { credentials: 'omit', cache: 'no-cache' })
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
    throw new Error(`offline copy failed: ${response.status}`)
  }
  const html = await response.text()
  const assets = await deps.caches.open(ASSETS_CACHE)
  const kept = new Set<string>()

  const keep = async (asset: Asset): Promise<Asset[]> => {
    let stored = await assets.match(asset.url)
    // Una imagen opaca (guardada sin CORS) se cambia por la de CORS cuando Media la da; si no,
    // se queda la que hay, sin bajarla otra vez.
    if (!stored || stored.type === 'opaque') {
      const fresh = await download(asset, deps, { opaque: !stored })
      if (fresh) {
        try {
          await assets.put(asset.url, fresh.clone())
          stored = fresh
        } catch {
          // Sin espacio (QuotaExceededError): la copia sigue sin este archivo, o con el de antes.
        }
      }
      if (!stored) return []
    }
    kept.add(asset.url)
    // Las fuentes y fondos de una hoja también hacen falta sin red.
    return asset.kind === 'style' ? styleAssets(await stored.text(), asset.url) : []
  }

  const nested: Asset[] = []
  await eachLimited(pageAssets(html, key), async (asset) => {
    nested.push(...(await keep(asset)))
  })
  await eachLimited(nested, async (asset) => {
    if (!kept.has(asset.url)) await keep(asset)
  })

  const pages = await deps.caches.open(PAGES_CACHE)
  await pages.put(
    key,
    new Response(options.strip === false ? html : withOfflineStrip(html), {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }),
  )
  return [...kept]
}

/** Deja solo las páginas y los archivos de la lista. */
export async function pruneCopies(
  keep: { pages: string[]; assets: string[] },
  deps: CopyDeps,
): Promise<void> {
  const pageKeys = new Set(keep.pages.map((path) => pageKey(deps.origin, path)))
  const assetKeys = new Set(keep.assets)
  const [pages, assets] = await Promise.all([
    deps.caches.open(PAGES_CACHE),
    deps.caches.open(ASSETS_CACHE),
  ])
  for (const { url } of await pages.keys()) if (!pageKeys.has(url)) await pages.delete(url)
  for (const { url } of await assets.keys()) if (!assetKeys.has(url)) await assets.delete(url)
}

/** Borra todas las copias de este dispositivo. */
export async function clearCopies(deps: Pick<CopyDeps, 'caches'>): Promise<void> {
  await Promise.all([deps.caches.delete(PAGES_CACHE), deps.caches.delete(ASSETS_CACHE)])
}
