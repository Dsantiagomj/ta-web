// Guías sin conexión (PREM-14, S25). El service worker solo es el plan B cuando no hay red: nunca
// escribe en una caché ni cambia una respuesta que llegó. Las copias las guarda la página
// (src/lib/offline), sin cookies, y solo para un miembro Premium; al salir de la cuenta o al
// terminar el Premium se borran y este worker se da de baja.
// - Una navegación va a la red. Si falla (o tarda más de SLOW_MS y hay copia), sirve la copia
//   guardada de esa guía o, si no hay, la de /sin-conexion.
// - Un script, una hoja de estilos, una fuente o una imagen propios, o una imagen de otro origen,
//   van a la red; si falla, la copia guardada. Una imagen de Media vale en cualquier tamaño (`<nombre>-<ancho>x<alto>.<ext>`).
// - /api, /cuenta, /entrar y /admin no pasan nunca por aquí.
'use strict'

const PAGES = 'ta-offline-pages-v1'
const ASSETS = 'ta-offline-assets-v1'
const FALLBACK = '/sin-conexion'
const NEVER = /^\/(api|cuenta|entrar|admin)(\/|$)/
const ASSET_DESTINATIONS = new Set(['script', 'style', 'font', 'image'])
const SLOW_MS = 6000

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const own = url.origin === self.location.origin
  if (own && NEVER.test(url.pathname)) return
  if (request.mode === 'navigate') {
    if (own) event.respondWith(navigate(request, url))
    return
  }
  // De otro origen solo las imágenes (Media): los scripts de terceros siguen su camino.
  const wanted = own ? ASSET_DESTINATIONS.has(request.destination) : request.destination === 'image'
  if (wanted) event.respondWith(asset(request, url))
})

/** La clave de una página guardada: origen y ruta, sin la barra final ni la consulta. */
function pageKey(origin, pathname) {
  return origin + (pathname.replace(/\/+$/, '') || '/')
}

async function navigate(request, url) {
  // La red primero: mirar las copias no retrasa una navegación con conexión.
  const network = fetch(request)
  network.catch(() => {})
  const pages = await caches.open(PAGES)
  const saved = await pages.match(pageKey(url.origin, url.pathname))
  if (!saved) {
    try {
      return await network
    } catch (error) {
      const fallback = await pages.match(pageKey(url.origin, FALLBACK))
      if (fallback) return fallback
      throw error
    }
  }
  // Con copia, una red que no contesta (mala señal) no deja la página en blanco.
  const late = new Promise((resolve) => setTimeout(() => resolve(null), SLOW_MS))
  try {
    const response = await Promise.race([network, late])
    return response && response.status < 500 ? response : saved
  } catch {
    return saved
  }
}

/** El nombre de un archivo de Media sin el tamaño ni la extensión. */
function stem(url) {
  return url.origin + url.pathname.replace(/(-\d+x\d+)?\.[a-z0-9]+$/i, '')
}

async function asset(request, url) {
  try {
    return await fetch(request)
  } catch (error) {
    const assets = await caches.open(ASSETS)
    const hit = await assets.match(url.href, { ignoreVary: true })
    if (hit) return hit
    if (request.destination === 'image') {
      const wanted = stem(url)
      for (const key of await assets.keys()) {
        if (stem(new URL(key.url)) === wanted) return assets.match(key, { ignoreVary: true })
      }
    }
    throw error
  }
}
