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
 * Si un documento de esta ruta puede llevar anuncios. El panel de Payload nunca: su CSP sigue
 * cerrada a terceros. Falla cerrado: la ruta del proxy llega sin decodificar, así que se
 * decodifica una vez, en minúsculas y sin barras repetidas, antes de compararla; una ruta que no
 * se decodifica, o que sigue llevando «%» (codificada dos veces), no lleva anuncios. Ninguna
 * página pública tiene «%» en su dirección.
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
  return path !== '/admin' && !path.startsWith('/admin/')
}

/**
 * Script inline del <head> que carga los anuncios. Las páginas son ISR (el mismo HTML para
 * todos), así que el servidor no distingue a un miembro premium: el navegador pregunta antes a
 * /api/me y, con `premium: true`, no carga ninguno de los dos scripts. La misma petición sirve
 * al botón de cuenta de la cabecera (`window.__taMe`, que lee AccountSlot): la página sigue
 * haciendo una sola llamada. Con las cuentas apagadas no hay /api/me: anuncios para todos.
 *
 * - Espera al evento `load`: los anuncios no compiten con el primer pintado, la imagen del LCP
 *   ni la hidratación (los anuncios automáticos insertan nodos en la página).
 * - AdSense va primero: su banner de consentimiento (Privacidad y mensajes, una CMP certificada
 *   por Google) expone la API IAB TCF que lee Seedtag.
 * - Dentro de un marco no: la vista previa en vivo del panel enmarca la web.
 * - Escribe `--ads-bottom` en <html> con el alto del anuncio fijo pegado al borde de abajo de
 *   la pantalla, para que el Ko-fi flotante suba por encima (site.css).
 */
export function adsScript({ members }: { members: boolean }): string {
  const config = JSON.stringify({
    m: members ? 1 : 0,
    g: ADSENSE_SCRIPT,
    f: FLOWER_ADS_SCRIPT,
    k: SHARED_ME_KEY,
  }).replace(/</g, '\\u003c')
  return `(function(c){var w=window,d=document,h=d.documentElement,me=null;if(c.m){me=fetch('/api/me',{cache:'no-store',credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null});w[c.k]=me}if(w.top!==w)return;function add(s,x){var e=d.createElement('script');e.async=true;e.src=s;if(x)e.crossOrigin='anonymous';d.head.appendChild(e)}function watch(){var t=0,last='';function measure(){t=0;var b=0,v=w.innerHeight,l=d.querySelectorAll('ins.adsbygoogle[data-anchor-status]');for(var i=0;i<l.length;i++){var r=l[i].getBoundingClientRect();if(r.height>0&&r.top>v/2&&r.bottom>=v-1)b=Math.max(b,Math.ceil(v-r.top))}var p=b+'px';if(p!==last){last=p;h.style.setProperty('--ads-bottom',p)}}function queue(){if(!t)t=w.requestAnimationFrame(measure)}new w.MutationObserver(queue).observe(h,{subtree:true,childList:true,attributes:true,attributeFilter:['style','data-anchor-status']});w.addEventListener('resize',queue)}var loaded=new Promise(function(r){if(d.readyState==='complete')r();else w.addEventListener('load',function(){r()})});Promise.all([me,loaded]).then(function(v){if(v[0]&&v[0].premium===true)return;add(c.g,1);add(c.f,0);watch()})})(${config});`
}
