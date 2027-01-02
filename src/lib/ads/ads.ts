import { isDevEnvironment } from '@/lib/dev-gate/dev-gate'
import { SHARED_ME_KEY } from '@/lib/site/me'
import { MAY_HAVE_SESSION } from '@/lib/site/session-hint'

import type { AdNetwork } from './networks'

type Env = Record<string, string | undefined>

/**
 * Los anuncios en la web pública: permitidos con ADS_ENABLED=1, que se lee en cada petición,
 * como UMAMI_*, y abre la CSP (src/lib/site/csp.ts). Qué redes cargan lo decide Torre en el
 * panel (global «Publicidad», src/lib/ads/networks.ts). Nunca en el entorno dev, cuyo dominio
 * AdSense no sirve.
 */
export function adsEnabled(env: Env): boolean {
  return env.ADS_ENABLED?.trim() === '1' && !isDevEnvironment(env)
}

/**
 * Las rutas que nunca llevan anuncios ni la CSP abierta: el panel de Payload, la vista previa de
 * un borrador (con la sesión del panel), y las pantallas de la cuenta (entrar, registrarse,
 * recuperar la contraseña, Mi cuenta), donde se escriben contraseñas: un script de terceros ahí
 * podría leerlas al teclearse.
 *
 * No protege la sesión: los scripts de las redes corren en nuestro origen en todas las páginas
 * públicas, y desde cualquiera pueden llamar con las cookies del visitante a /api/me,
 * /api/progress, la exportación de la cuenta o los POST que solo miran el Origin, y con un
 * administrador navegando la web, a la API REST del panel. Es inherente a cargar anuncios en la
 * propia página; se aceptó así (AGENTS.md, Ads).
 */
export const NO_ADS_PATHS = ['/admin', '/vista-previa', '/entrar', '/cuenta'] as const

/** Cuánto espera el script a /api/me antes de dar al visitante por no premium. */
export const ME_TIMEOUT_MS = 3000

/**
 * Cuánto esperan las redes que esperan al consentimiento a que aparezca la API TCF de la CMP de
 * AdSense. Si no aparece, no cargan nunca: sin ella no se sabe si el banner tenía que salir.
 */
export const TCF_WAIT_MS = 10_000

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
    // Una dirección mal codificada la escribe cualquiera: no es un error que reportar.
    return false
  }
  if (path.includes('%')) return false
  path = path.toLowerCase().replace(/\/{2,}/g, '/')
  return !NO_ADS_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

// La primera versión estable con medición es la 2.0.0. No cuentan las candidatas.
export function measureAds(version: string | undefined): boolean {
  return /^\d+\.\d+\.\d+$/.test(version ?? '') && Number(version?.split('.')[0]) >= 2
}

// La carga puede adelantarse a la hidratación. Guardamos las señales en el documento y
// avisamos también a AdMeasurement si ya está montado. El cargador no espera a la medición.
// El script de flower-ads solo inyecta el de Seedtag: contamos la carga del segundo.
const observeAds = `
if(typeof w.taTrack==='function'&&(!me||v[0]&&(v[0].signedIn===false||v[0].premium===false))){
  try {
    var signals=w.__taAdSignals={};
    function signal(name){
      if(name in signals)return;
      signals[name]=true;
      w.dispatchEvent(new w.Event('ta:ad-signal'));
    }
    d.addEventListener('load',function(event){
      var el=event.target;
      if(el.tagName!=='SCRIPT')return;
      if(el.src.startsWith('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'))signal('adsense_loaded');
      if(el.src.startsWith('https://t.seedtag.com/t/'))signal('seedtag_loaded');
    },true);
    signal('ready');
  }catch(e){}
}
`

/**
 * Script inline del <head> que carga las redes de anuncios del panel. Las páginas son ISR (el
 * mismo HTML para todos), así que el servidor no distingue a un miembro premium: el navegador
 * pregunta antes a /api/me y, con `premium: true`, no carga ninguna. La petición queda en
 * `window.__taMe`, de donde la toma `getMe` (src/lib/site/me.ts): la página entera hace una sola.
 * Sin indicio de sesión (src/lib/site/session-hint.ts) no se pregunta, y con las cuentas apagadas
 * no hay /api/me: anuncios.
 *
 * - Si /api/me falla o tarda más de ME_TIMEOUT_MS, anuncios: no se sabe que sea premium. El
 *   botón de cuenta sigue esperando su respuesta.
 * - Espera al evento `load`: los anuncios no compiten con el primer pintado, la imagen del LCP
 *   ni la hidratación (los anuncios automáticos insertan nodos en la página).
 * - Primero las redes que no esperan al consentimiento (AdSense, cuyo banner de Privacidad y
 *   mensajes es una CMP certificada por Google). Las que esperan (flower-ads, Seedtag) cargan
 *   cuando todas esas ya cargaron, la API IAB TCF (`__tcfapi`) apareció antes de TCF_WAIT_MS y
 *   su `addEventListener` dice que el RGPD no aplica (`gdprApplies: false`) o que el
 *   consentimiento está resuelto (`tcloaded`, o `useractioncomplete` cuando el visitante responde
 *   al banner). Cada red lee luego su propio consentimiento en esa API. Sin API, con la CMP
 *   fallando, si una de las primeras no carga, o si no hay ninguna activa, las que esperan no
 *   cargan: nunca sin el banner. Lo que lance `__tcfapi` se ignora a propósito: es código de la
 *   CMP, no nuestro, y el resultado ya es el seguro (esas redes no cargan).
 * - Ni en un marco (la vista previa en vivo del panel enmarca la web) ni en NO_ADS_PATHS,
 *   comparadas como servesAds (decodificada una vez, en minúsculas, sin barras repetidas, nada
 *   con «%»). Los enlaces a /cuenta del menú de cuenta son <a> normales: una navegación dentro de
 *   la app no recarga el documento y los scripts de la página de antes seguirían allí; a /entrar
 *   siempre se llega con el documento entero.
 * - Escribe `--ads-bottom` en <html> con el alto del anuncio fijo pegado al borde de abajo de
 *   la pantalla, para que el Ko-fi flotante suba por encima (site.css).
 */
export function adsScript({
  members,
  networks,
  measure = false,
}: {
  members: boolean
  measure?: boolean
  networks: Pick<AdNetwork, 'src' | 'crossOrigin' | 'waitsForConsent'>[]
}): string {
  const config = JSON.stringify({
    m: members ? 1 : 0,
    n: networks.map((network) => ({
      s: network.src,
      x: network.crossOrigin ? 1 : 0,
      c: network.waitsForConsent ? 1 : 0,
    })),
    k: SHARED_ME_KEY,
    h: MAY_HAVE_SESSION.source,
    x: NO_ADS_PATHS,
    t: ME_TIMEOUT_MS,
    w: TCF_WAIT_MS,
  }).replace(/</g, '\\u003c')
  return `(function(c){var w=window,d=document,h=d.documentElement,me=null;if(c.m&&new RegExp(c.h).test(d.cookie)){me=fetch('/api/me',{cache:'no-store',credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null});w[c.k]=me}if(w.top!==w)return;var p;try{p=decodeURIComponent(w.location.pathname)}catch(e){return}if(p.indexOf('%')>=0)return;p=p.toLowerCase().replace(/\\/{2,}/g,'/');for(var i=0;i<c.x.length;i++){if(p===c.x[i]||p.indexOf(c.x[i]+'/')===0)return}var first=[],later=[];for(i=0;i<c.n.length;i++)(c.n[i].c?later:first).push(c.n[i]);function add(n,done){var e=d.createElement('script');e.async=true;e.src=n.s;if(n.x)e.crossOrigin='anonymous';if(done)e.onload=done;d.head.appendChild(e)}function consented(){var waited=0,done=0;(function check(){if(typeof w.__tcfapi==='function'){try{w.__tcfapi('addEventListener',2,function(tc,ok){if(done||!ok||!tc)return;if(tc.gdprApplies===false||tc.eventStatus==='tcloaded'||tc.eventStatus==='useractioncomplete'){done=1;for(var j=0;j<later.length;j++)add(later[j])}})}catch(e){}}else if(waited<c.w){waited+=100;w.setTimeout(check,100)}})()}function watch(){var t=0,last='';function measure(){t=0;var b=0,v=w.innerHeight,l=d.querySelectorAll('ins.adsbygoogle[data-anchor-status]');for(var i=0;i<l.length;i++){var r=l[i].getBoundingClientRect();if(r.height>0&&r.top>v/2&&r.bottom>=v-1)b=Math.max(b,Math.ceil(v-r.top))}var q=b+'px';if(q!==last){last=q;h.style.setProperty('--ads-bottom',q)}}function queue(){if(!t)t=w.requestAnimationFrame(measure)}new w.MutationObserver(queue).observe(h,{subtree:true,childList:true,attributes:true,attributeFilter:['style','data-anchor-status']});w.addEventListener('resize',queue)}var answer=me&&Promise.race([me,new Promise(function(r){w.setTimeout(function(){r(null)},c.t)})]);var loaded=new Promise(function(r){if(d.readyState==='complete')r();else w.addEventListener('load',function(){r()})});Promise.all([answer,loaded]).then(function(v){if(v[0]&&v[0].premium===true)return;${measure ? observeAds : ''}var pending=first.length;function one(){pending--;if(!pending&&later.length)consented()}for(var j=0;j<first.length;j++)add(first[j],one);watch()})})(${config});`
}
