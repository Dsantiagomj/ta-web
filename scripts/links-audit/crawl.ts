// La parte con red de pnpm links:audit: baja el sitemap y las páginas, y resuelve los
// destinos de los enlaces sin seguir redirecciones. Solo GET, con el user-agent ta-link-audit.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { TargetResult } from './analyze'

const HEADERS = { 'user-agent': 'ta-link-audit' }
const WORKERS = 6

/** Corre `task` sobre cada elemento con `WORKERS` en paralelo. */
export async function pool<T>(items: T[], task: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const worker = async () => {
    while (next < items.length) await task(items[next++])
  }
  await Promise.all(Array.from({ length: WORKERS }, worker))
}

export async function readSitemap(base: string): Promise<string[]> {
  const res = await fetch(new URL('/sitemap.xml', base), { headers: HEADERS })
  if (!res.ok) throw new Error(`sitemap.xml respondió ${res.status}`)
  const xml = await res.text()
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  return [...new Set(paths)]
}

/** El HTML de una ruta; con `cacheDir`, lo reutiliza si ya se bajó y lo guarda si no. */
export async function fetchPage(
  base: string,
  path: string,
  cacheDir?: string,
): Promise<string | undefined> {
  const file = cacheDir ? join(cacheDir, `${encodeURIComponent(path)}.html`) : undefined
  if (file) {
    try {
      return await readFile(file, 'utf8')
    } catch {
      // No está en la caché: se baja.
    }
  }
  try {
    const res = await fetch(new URL(path, base), { headers: HEADERS })
    if (!res.ok) return undefined
    const html = await res.text()
    if (file && cacheDir) {
      await mkdir(cacheDir, { recursive: true })
      await writeFile(file, html)
    }
    return html
  } catch {
    return undefined
  }
}

const MAX_HOPS = 5

// `location` repetida: fetch junta los valores con «, ». Una URL con coma suelta no es
// un caso real del sitio, y partir por «, » es lo que distingue el duplicado.
const locationsOf = (res: Response) =>
  (res.headers.get('location') ?? '').split(', ').filter(Boolean)

/** Resuelve un destino sin seguir redirecciones; las de la cadena las sigue a mano. */
export async function resolveTarget(base: string, path: string): Promise<TargetResult> {
  const first = await fetch(new URL(path, base), { headers: HEADERS, redirect: 'manual' })
  const locations = locationsOf(first)
  const result: TargetResult = { status: first.status, locations }
  if (first.status < 300 || first.status >= 400 || locations.length !== 1) return result
  let url = new URL(locations[0], new URL(path, base))
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const res = await fetch(url, { headers: HEADERS, redirect: 'manual' })
    const next = locationsOf(res)
    if (res.status >= 300 && res.status < 400 && next.length >= 1) {
      url = new URL(next[0], url)
      continue
    }
    return { ...result, finalStatus: res.status, finalPath: url.pathname + url.search }
  }
  return result
}
