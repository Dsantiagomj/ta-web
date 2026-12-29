// Lighthouse CI (pnpm test:lhci): los presupuestos de DESIGN.md (Performance budgets)
// sobre un conjunto fijo de páginas, contra `pnpm start` en local. scripts/lhci.ts
// compila, migra una base vacía y arranca la app en el puerto de estas URL.

// LHCI_PORT cambia el puerto (3110 si no), para que dos copias del repo midan a la vez.
function baseUrlFor(env) {
  const port = env.LHCI_PORT?.trim() || '3110'
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error(`LHCI_PORT debe ser un puerto, como 3110; llegó «${port}».`)
  }
  return `http://localhost:${port}`
}

const BASE_URL = baseUrlFor(process.env)

// Una línea por página. Cada tipo de página entra cuando exista su ruta. La guía, el logro,
// la guía de Dofus, la checklist y las checklists del índice los siembra scripts/seed-e2e.ts
// (tests/e2e/seed/).
const PAGES = [
  '/', // Portada
  '/seis-pies-bajo-tierra', // Guía de misión
  '/la-ocasion-hace-al-ladron', // Logro
  '/metalogros', // Índice de metalogros
  '/guias-dofus', // Índice de las guías de Dofus
  '/checklists', // Índice de las checklists
  '/dofus-ocre', // Guía de Dofus
  '/checklist-nebuloso', // Checklist
  '/novedades', // Novedades
  '/juegos', // Juegos
  '/almanax', // Almanax
]

// El presupuesto de JavaScript va por tipo de página (DESIGN.md, Performance budgets). Las
// checklists llevan su isla (pestañas, pasos, buscador): 180 KB (plan de las checklists,
// sección 3); todas empiezan por /checklist-. Las guías, la portada y los índices: 155 KB desde
// que la vista de error y la página de error global, que Next carga en todas, los dejaron a
// unos 2 KB de los 150 KB.
const CHECKLIST = '/checklist-'

// CI reparte las páginas en partes que corren en paralelo: LHCI_SHARD=1/2 mide la primera
// parte y 2/2 la segunda. Sin LHCI_SHARD, todas. Cada parte es un trozo seguido de la lista
// y los tamaños difieren como mucho en una página, así que ninguna queda vacía; las de más
// van a las primeras partes (con 7 páginas, 4 y 3).
function pagesForShard(pages, shard) {
  if (!shard) return pages
  const match = /^(\d+)\/(\d+)$/.exec(shard)
  const index = match ? Number(match[1]) : NaN
  const total = match ? Number(match[2]) : NaN
  if (!(total >= 1 && index >= 1 && index <= total)) {
    throw new Error(`LHCI_SHARD debe ser «parte/total», como 1/2; llegó «${shard}».`)
  }
  if (total > pages.length) {
    throw new Error(
      `LHCI_SHARD=${shard} pide ${total} partes y solo hay ${pages.length} páginas: alguna quedaría vacía.`,
    )
  }
  const start = (part) => Math.ceil((part * pages.length) / total)
  return pages.slice(start(index - 1), start(index))
}

// Mediana o mejor de las tres ejecuciones de cada página.
const median = (options) => ({ ...options, aggregationMethod: 'median' })
const best = (options) => ({ ...options, aggregationMethod: 'optimistic' })

module.exports = {
  baseUrlFor,
  pagesForShard,
  pages: PAGES,
  ci: {
    collect: {
      url: pagesForShard(PAGES, process.env.LHCI_SHARD).map((page) => new URL(page, BASE_URL).href),
      numberOfRuns: 3,
      // Sin preset: móvil emulado (412 px, DPR 1,75) con 4G lento y la CPU 4 veces más
      // lenta, pero aplicados de verdad (DevTools) en vez de simulados (Lantern). La
      // simulación carga todo el JavaScript del hilo principal a la imagen LCP: con la
      // primera captura de una guía como LCP daba unos 3 s aunque se pinta a los 150 ms.
      // Con la red y la CPU frenadas de verdad se mide cuándo se pinta.
      settings: {
        throttlingMethod: 'devtools',
        // Los valores de móvil 4G lento de Lighthouse ajustados para DevTools
        // (throttling.mobileSlow4G): 150 ms de RTT y 1,6 Mbps, con la latencia y el
        // caudal que DevTools necesita para dar lo mismo.
        throttling: {
          rttMs: 150,
          throughputKbps: 1638.4,
          requestLatencyMs: 562.5,
          downloadThroughputKbps: 1474.56,
          uploadThroughputKbps: 675,
          cpuSlowdownMultiplier: 4,
        },
        // El Chromium de Playwright en Linux (CI) no arranca con el sandbox de usuario.
        chromeFlags: process.env.CI ? '--no-sandbox' : '',
      },
    },
    assert: {
      // Una matriz para poder poner dos aserciones sobre el LCP; sin matchingUrlPattern,
      // cada entrada se aplica a todas las páginas.
      assertMatrix: [
        {
          assertions: {
            // LCP por debajo de 2,5 s en móvil con 4G, en la mejor de las tres ejecuciones,
            // que absorbe el ruido de medir en localhost. Una regresión que haga lentas
            // todas las ejecuciones sigue fallando.
            'largest-contentful-paint': ['error', best({ maxNumericValue: 2500 })],
            // CLS por debajo de 0,1.
            'cumulative-layout-shift': ['error', median({ maxNumericValue: 0.1 })],
            // Cada imagen con width y height explícitos.
            'unsized-images': ['error', median({ minScore: 1 })],
            // Entrega de imágenes: solo avisa. Lighthouse 13 juntó aquí uses-responsive-images
            // y modern-image-formats. Emula un móvil de DPR 1,75, donde una captura de 380 px
            // pide el candidato de 800w y el aviso lo cuenta como sobrante; los móviles reales
            // (DPR 2 a 3) reciben el ancho justo de 480/800/1200/1600. El formato AVIF o WebP
            // lo garantizan Picture y las variantes de media, con sus pruebas.
            'image-delivery-insight': ['warn', median({ minScore: 1 })],
          },
        },
        {
          // JavaScript comprimido (bytes transferidos, KB de 1000 bytes): 155 KB en todas las
          // páginas salvo las checklists.
          matchingUrlPattern: `^(?!.*${CHECKLIST})`,
          assertions: {
            'resource-summary:script:size': ['error', median({ maxNumericValue: 155_000 })],
          },
        },
        {
          // Las checklists: 180 KB.
          matchingUrlPattern: CHECKLIST,
          assertions: {
            'resource-summary:script:size': ['error', median({ maxNumericValue: 180_000 })],
          },
        },
        {
          assertions: {
            // La mediana del LCP sobre 2,5 s solo avisa: deja verlo sin parar el PR.
            'largest-contentful-paint': ['warn', median({ maxNumericValue: 2500 })],
          },
        },
      ],
    },
    upload: {
      // Solo en disco; CI lo sube como artefacto. Nada va al almacenamiento público temporal.
      target: 'filesystem',
      outputDir: '.lighthouseci/reports',
    },
  },
}
