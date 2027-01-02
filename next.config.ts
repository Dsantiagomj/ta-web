import { withPayload } from '@payloadcms/next/withPayload'
import { withSentryConfig } from '@sentry/nextjs/config'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

import { searchPageHeaders } from './src/lib/site/edge-cache'
import { panelThemeHints } from './src/lib/site/panel-theme-hints'
import { publicImageHeaders } from './src/lib/site/public-image-headers'
import { readerHeaders } from './src/lib/site/reader-headers'
import { securityHeaders } from './src/lib/site/security-headers'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const nextConfig: NextConfig = {
  // La suite E2E arranca un segundo servidor, con Umami encendido, sobre una copia del build en
  // otra carpeta (tests/e2e/app-server.ts): las páginas guardadas (ISR) llevan el entorno con el
  // que se generaron y no se pueden compartir entre servidores con entornos distintos.
  distDir: process.env.NEXT_DIST_DIR?.trim() || '.next',
  // AGENTS.md es nuestro contrato, escrito a mano; next dev no debe añadirle su bloque.
  agentRules: false,
  // Sin la burbuja de Next en desarrollo: tapaba el panel en cada captura.
  devIndicators: false,
  // Payload genera las variantes AVIF y WebP al subir; la app nunca optimiza imágenes al vuelo.
  images: {
    unoptimized: true,
  },
  // Sin `X-Powered-By`: ni el de Next ni el que añade withPayload. No dice a nadie qué hay detrás.
  poweredByHeader: false,
  // En Railway y en GitHub Actions los tipos ya los comprobó el job Tipos del CI, obligatorio
  // para fusionar y para lanzar un release. Repetirlo sumaba 80 segundos a cada despliegue.
  typescript: {
    ignoreBuildErrors: Boolean(process.env.RAILWAY_ENVIRONMENT_NAME || process.env.GITHUB_ACTIONS),
  },
  // Las páginas guardadas (ISR) y la caché de datos viven en memoria, comprimidas, y no en .next
  // (isrFlushToDisk, abajo): cada archivo que Next escribe cuenta como memoria del contenedor. El
  // tope es para todo lo guardado; lo que no cabe se vuelve a generar al pedirlo
  // (docs/agents/nextjs.md, Page storage).
  cacheHandler: path.resolve(dirname, 'src/lib/site/compressed-cache.ts'),
  cacheMaxMemorySize: 256 * 1024 * 1024,
  // Las cabeceras de seguridad en todas las rutas (src/lib/site/security-headers.ts),
  // public/img cacheada en el navegador y en la CDN (src/lib/site/public-image-headers.ts), el
  // lector de capturas guardado para siempre (src/lib/site/reader-headers.ts) y /buscar cacheada en la CDN (src/lib/site/edge-cache.ts).
  headers: async () => [
    ...(await securityHeaders()),
    ...(await publicImageHeaders()),
    ...(await readerHeaders()),
    ...(await searchPageHeaders()),
  ],
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
    rules: {
      // `import css from './x.pcss?raw'`: la hoja como texto, para la que va dentro del HTML
      // (src/lib/site/inline-css.ts). No acaba en .css porque Next trata esas aparte y no compila.
      '*.pcss': { condition: { query: '?raw' }, type: 'text' },
    },
  },
  experimental: {
    // La 404 de lo que no es de ninguna ruta (src/app/global-not-found.tsx). Sin ella, con dos
    // layouts raíz (el sitio y el panel), Next enseña la suya, en inglés.
    globalNotFound: true,
    // Sin copia en disco de lo que guarda el cacheHandler de arriba.
    isrFlushToDisk: false,
    // El panel guarda cada documento con una Server Action; una checklist larga (200 pasos)
    // pasa del límite de 1 MB de Next y el guardado falla. /admin va tras Cloudflare Access.
    serverActions: { bodySizeLimit: '10mb' },
    // Next 16.5 minifica cada módulo por su cuenta antes de juntarlos en trozos: aquí suma unos
    // 600 bytes gzip a todas las páginas, que van pegadas a su presupuesto (lighthouserc.cjs).
    turbopackMinifyBeforeChunking: false,
  },
}

// withPayload, con la pregunta del tema del sistema solo en /admin (src/lib/site/panel-theme-hints.ts).
const payloadConfig = panelThemeHints(withPayload(nextConfig, { devBundleServerPackages: false }))

const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN?.trim() || undefined

// Sentry solo en el servidor (src/instrumentation.ts). Sin SENTRY_AUTH_TOKEN no se suben
// mapas de código: el build no habla con Sentry y no hace falta ninguna variable suya.
const config = withSentryConfig(payloadConfig, {
  org: 'dsmjdev',
  project: 'ta-web',
  sentryUrl: 'https://us.sentry.io',
  authToken: sentryAuthToken,
  sourcemaps: { disable: !sentryAuthToken },
  // Sin SDK de navegador: el manifiesto de rutas solo serviría al cliente y listaría /admin.
  routeManifestInjection: false,
  // El plugin no envía a Sentry sus propios errores ni tiempos de compilación.
  telemetry: false,
  silent: !process.env.CI,
})

// withSentryConfig añade las metas sentry-trace y baggage a cada página para que el SDK de
// navegador continúe la traza. Sin ese SDK no sirven y publicarían la clave del DSN.
delete config.experimental?.clientTraceMetadata

export default config
