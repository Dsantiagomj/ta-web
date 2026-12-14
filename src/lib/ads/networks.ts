// Las redes de anuncios que Torre gestiona en el panel (global «Publicidad», src/globals/Ads.ts):
// qué guarda cada una, cómo se lee su script y lo que la web hace con ellas (el script del
// <head>, src/lib/ads/ads.ts, y /ads.txt). Sin Payload ni Next: lo usan el panel y la web.

/** El ID de editor de AdSense, el de su línea de ads.txt y su script. */
export const ADSENSE_PUBLISHER = 'pub-3849139476871193'

/** El script de AdSense: los anuncios automáticos y el banner de consentimiento (Privacidad y
 * mensajes, la CMP certificada por Google). */
export const ADSENSE_SCRIPT = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${ADSENSE_PUBLISHER}`

/** La etiqueta de flower-ads para el sitio. Solo inyecta el script de Seedtag (t.seedtag.com). */
export const FLOWER_ADS_SCRIPT = 'https://flower-ads.com/tag/torrentearcano/torrentearcano.js'

/** Una red tal cual se guarda en el panel. */
export interface StoredAdNetwork {
  name: string
  active: boolean
  /** La dirección https del script (el panel la saca de la etiqueta <script> si se pega entera). */
  script: string
  /** La etiqueta de la red lleva crossorigin="anonymous". */
  crossOrigin: boolean
  /** Carga después del banner de consentimiento (el de AdSense). */
  waitsForConsent: boolean
  /** Sus líneas de ads.txt, una por renglón. */
  adsTxt: string
  /** La dirección de su panel (ingresos, impresiones), para Torre. */
  dashboard: string
}

/** Las redes de antes del panel: las que salen mientras «Publicidad» no se ha guardado nunca. */
export const DEFAULT_NETWORKS: StoredAdNetwork[] = [
  {
    name: 'Google AdSense',
    active: true,
    script: ADSENSE_SCRIPT,
    crossOrigin: true,
    waitsForConsent: false,
    adsTxt: `google.com, ${ADSENSE_PUBLISHER}, DIRECT, f08c47fec0942fa0`,
    dashboard: 'https://adsense.google.com/',
  },
  {
    name: 'flower-ads',
    active: true,
    script: FLOWER_ADS_SCRIPT,
    crossOrigin: false,
    waitsForConsent: true,
    adsTxt: '',
    dashboard: 'https://flower-ads.com/',
  },
]

/** Lo que el script del <head> necesita de una red activa. */
export interface AdNetwork {
  name: string
  src: string
  crossOrigin: boolean
  waitsForConsent: boolean
  adsTxt: string
}

export interface AdsSettings {
  /** El interruptor general del panel. */
  enabled: boolean
  /** Las redes activas con un script válido, en el orden del panel. */
  networks: AdNetwork[]
}

export type ParsedScript = { src: string; crossOrigin: boolean }

/** Por qué no vale lo escrito en el campo del script. */
export type ScriptProblem = 'empty' | 'tag' | 'url' | 'https' | 'credentials' | 'crossorigin'

/** Una sola etiqueta <script …></script> sin código dentro: lo que dan las redes. */
const SCRIPT_TAG = /^<script(\s[^>]*)?>\s*<\/script>$/i

/** Un atributo tras otro: nombre y, si lo lleva, su valor (entre comillas o sin ellas). */
const ATTRIBUTE = /\s*([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/gy

/**
 * Los atributos de la etiqueta, leídos uno a uno: un «src=» dentro del valor de otro atributo
 * no cuenta. `null` es un atributo sin valor; si alguno se repite, gana el primero, como en el
 * navegador. Lo que no se puede leer entero no vale.
 */
function attributes(text: string): Map<string, string | null> | null {
  const found = new Map<string, string | null>()
  ATTRIBUTE.lastIndex = 0
  while (ATTRIBUTE.lastIndex < text.length) {
    if (!text.slice(ATTRIBUTE.lastIndex).trim()) break
    const match = ATTRIBUTE.exec(text)
    if (!match) return null
    const name = match[1]!.toLowerCase()
    if (!found.has(name)) found.set(name, match[2] ?? match[3] ?? match[4] ?? null)
  }
  return found
}

/**
 * Lo que Torre pega como script de una red: la dirección https, o la etiqueta <script src> que
 * da la red, de la que se toma `src` y si lleva crossorigin="anonymous". Una etiqueta con código
 * dentro, varias etiquetas, una dirección que no es https o que lleva usuario y contraseña no
 * valen: la web solo carga archivos de script por https (la CSP de src/lib/site/csp.ts).
 */
export function parseAdScript(input: string): ParsedScript | { problem: ScriptProblem } {
  const text = input.trim()
  if (!text) return { problem: 'empty' }
  let src = text
  let crossOrigin = false
  if (text.startsWith('<')) {
    const tag = SCRIPT_TAG.exec(text)
    const attrs = tag ? attributes(tag[1] ?? '') : null
    const value = attrs?.get('src')
    if (!attrs || !value) return { problem: 'tag' }
    const cors = attrs.get('crossorigin')
    if (cors && cors.toLowerCase() !== 'anonymous') return { problem: 'crossorigin' }
    src = value.replace(/&amp;/g, '&').trim()
    crossOrigin = attrs.has('crossorigin')
  }
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return { problem: 'url' }
  }
  if (url.protocol !== 'https:') return { problem: 'https' }
  if (url.username || url.password) return { problem: 'credentials' }
  return { src: url.href, crossOrigin }
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const text = (value: unknown) => (typeof value === 'string' ? value : '')

/**
 * Lo guardado en «Publicidad», como lo usa la web. Sin guardar nunca (sin `networks`), las redes
 * de siempre; guardado sin redes, ninguna. Solo cuentan las activas cuyo script vale.
 */
export function resolveAds(stored: unknown): AdsSettings {
  const doc = asRecord(stored)
  const rows = Array.isArray(doc.networks) ? doc.networks : DEFAULT_NETWORKS
  const networks = rows.flatMap((value): AdNetwork[] => {
    const row = asRecord(value)
    if (row.active !== true) return []
    const parsed = parseAdScript(text(row.script))
    if ('problem' in parsed) return []
    return [
      {
        name: text(row.name).trim(),
        src: parsed.src,
        crossOrigin: parsed.crossOrigin || row.crossOrigin === true,
        waitsForConsent: row.waitsForConsent === true,
        adsTxt: text(row.adsTxt),
      },
    ]
  })
  return { enabled: doc.enabled !== false, networks }
}

/** Las redes que la web carga: ninguna con el interruptor apagado. */
export function liveNetworks(settings: AdsSettings): AdNetwork[] {
  return settings.enabled ? settings.networks : []
}

/**
 * El ads.txt: las líneas de las redes activas, sin repetir y sin renglones vacíos. Va aunque el
 * interruptor esté apagado: declara quién puede vender el espacio, no carga nada.
 */
export function adsTxt(settings: AdsSettings): string {
  const lines = settings.networks.flatMap((network) =>
    network.adsTxt
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean),
  )
  const unique = [...new Set(lines)]
  return ['# Vendedores autorizados de torrentearcano.com (panel: Ajustes, Publicidad).', ...unique]
    .join('\n')
    .concat('\n')
}
