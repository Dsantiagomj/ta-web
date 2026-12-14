import { isDevEnvironment } from '@/lib/dev-gate/dev-gate'
import { SHARED_ME_KEY } from '@/lib/site/shared-me'

type Env = Record<string, string | undefined>

/** El ID de editor de AdSense. `public/ads.txt` lleva el mismo (tests/unit/ads.test.ts). */
export const ADSENSE_PUBLISHER = 'pub-3849139476871193'

/** El script de AdSense: los anuncios automáticos y el banner de consentimiento (Privacidad y
 * mensajes, la CMP certificada por Google). */
export const ADSENSE_SCRIPT = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${ADSENSE_PUBLISHER}`

/** La etiqueta de flower-ads para el sitio. Solo inyecta el script de Seedtag (t.seedtag.com). */
export const FLOWER_ADS_SCRIPT = 'https://flower-ads.com/tag/torrentearcano/torrentearcano.js'

/**
 * Los anuncios (AdSense y flower-ads) en la web pública: encendidos con ADS_ENABLED=1, que se
 * lee en cada petición, como UMAMI_*. Nunca en el entorno dev, cuyo dominio AdSense no sirve.
 */
export function adsEnabled(env: Env): boolean {
  return env.ADS_ENABLED?.trim() === '1' && !isDevEnvironment(env)
}

/**
 * Las rutas que nunca llevan anuncios ni la CSP abierta: el panel de Payload, y las pantallas de
 * la cuenta (entrar, registrarse, recuperar la contraseña, Mi cuenta), donde se escriben
 * contraseñas y la sesión del miembro está en juego. Un script de terceros ahí podría leer lo
 * que se escribe o llamar a /api/me y /api/progress con la sesión.
 */
export const NO_ADS_PATHS = ['/admin', '/entrar', '/cuenta'] as const

/** Cuánto espera el script a /api/me antes de dar al visitante por no premium. */
export const ME_TIMEOUT_MS = 3000

/** Cuánto espera flower-ads a la API de consentimiento (TCF) de AdSense antes de cargar. */
export const TCF_WAIT_MS = 3000

/**
 * Si un documento de esta ruta puede llevar anuncios (NO_ADS_PATHS no). Falla cerrado: la ruta
 * del proxy llega sin decodificar, así que se decodifica una vez, en minúsculas y sin barras
 * repetidas, antes de compararla; una ruta que no se decodifica, o que sigue llevando «%»
 * (codificada dos veces), no lleva anuncios. Ninguna página pública tiene «%» en su dirección.
 */
export function servesAds(pathname: string): boolean {
  let path: string
  try {
    path = decodeURIComponent(pathname)
  } catch {
    return false
  }
  if (path.includes('%')) return false
  path = path.toLowerCase().replace(/\/{2,}/g, '/')
  return !NO_ADS_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

/**
 * Script inline del <head> que carga los anuncios. Las páginas son ISR (el mismo HTML para
 * todos), así que el servidor no distingue a un miembro premium: el navegador pregunta antes a
 * /api/me y, con `premium: true`, no carga ninguno de los dos scripts. La misma petición sirve
 * al botón de cuenta de la cabecera (`window.__taMe`, que lee AccountSlot): la página sigue
 * haciendo una sola llamada. Con las cuentas apagadas no hay /api/me: anuncios para todos.
 *
 * - Si /api/me falla o tarda más de ME_TIMEOUT_MS, anuncios: no se sabe que sea premium. El
 *   botón de cuenta sigue esperando su respuesta.
 * - Espera al evento `load`: los anuncios no compiten con el primer pintado, la imagen del LCP
 *   ni la hidratación (los anuncios automáticos insertan nodos en la página).
 * - flower-ads (Seedtag) carga cuando AdSense ya cargó y su banner de consentimiento
 *   (Privacidad y mensajes, una CMP certificada por Google) expone la API IAB TCF
 *   (`__tcfapi`), o a los TCF_WAIT_MS si no aparece (fuera de Europa no hay mensaje). Si AdSense
 *   no carga, flower-ads tampoco: nunca sin el banner.
 * - Ni en un marco (la vista previa en vivo del panel enmarca la web) ni en NO_ADS_PATHS,
 *   comparadas como servesAds (decodificada una vez, en minúsculas, sin barras repetidas, nada
 *   con «%»). Los enlaces a /cuenta del menú de cuenta son <a> normales: una navegación dentro de
 *   la app no recarga el documento y los scripts de la página de antes seguirían allí; a /entrar
 *   siempre se llega con el documento entero.
 * - Escribe `--ads-bottom` en <html> con el alto del anuncio fijo pegado al borde de abajo de
 *   la pantalla, para que el Ko-fi flotante suba por encima (site.css).
 */
export function adsScript({ members }: { members: boolean }): string {
  const config = JSON.stringify({
    m: members ? 1 : 0,
    g: ADSENSE_SCRIPT,
    f: FLOWER_ADS_SCRIPT,
    k: SHARED_ME_KEY,
    x: NO_ADS_PATHS,
    t: ME_TIMEOUT_MS,
    w: TCF_WAIT_MS,
  }).replace(/</g, '\\u003c')
  return `(function(c){var w=window,d=document,h=d.documentElement,me=null;if(c.m){me=fetch('/api/me',{cache:'no-store',credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null});w[c.k]=me}if(w.top!==w)return;var p;try{p=decodeURIComponent(w.location.pathname)}catch(e){return}if(p.indexOf('%')>=0)return;p=p.toLowerCase().replace(/\\/{2,}/g,'/');for(var i=0;i<c.x.length;i++){if(p===c.x[i]||p.indexOf(c.x[i]+'/')===0)return}function add(s,x,done){var e=d.createElement('script');e.async=true;e.src=s;if(x)e.crossOrigin='anonymous';if(done)e.onload=done;d.head.appendChild(e)}function flower(){var waited=0;(function check(){if(typeof w.__tcfapi==='function'||waited>=c.w)add(c.f,0);else{waited+=100;w.setTimeout(check,100)}})()}function watch(){var t=0,last='';function measure(){t=0;var b=0,v=w.innerHeight,l=d.querySelectorAll('ins.adsbygoogle[data-anchor-status]');for(var i=0;i<l.length;i++){var r=l[i].getBoundingClientRect();if(r.height>0&&r.top>v/2&&r.bottom>=v-1)b=Math.max(b,Math.ceil(v-r.top))}var q=b+'px';if(q!==last){last=q;h.style.setProperty('--ads-bottom',q)}}function queue(){if(!t)t=w.requestAnimationFrame(measure)}new w.MutationObserver(queue).observe(h,{subtree:true,childList:true,attributes:true,attributeFilter:['style','data-anchor-status']});w.addEventListener('resize',queue)}var answer=me&&Promise.race([me,new Promise(function(r){w.setTimeout(function(){r(null)},c.t)})]);var loaded=new Promise(function(r){if(d.readyState==='complete')r();else w.addEventListener('load',function(){r()})});Promise.all([answer,loaded]).then(function(v){if(v[0]&&v[0].premium===true)return;add(c.g,1,flower);watch()})})(${config});`
}
