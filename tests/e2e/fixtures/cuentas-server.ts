import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { PlaywrightTestConfig } from '@playwright/test'

import { analyticsWebServer } from '../app-server'

type WebServer = Extract<PlaywrightTestConfig['webServer'], unknown[]>[number]

// El servidor de las pruebas E2E de cuentas (tests/e2e/cuentas-*.spec.ts). El resto de la suite
// espera las cuentas apagadas (por ejemplo, tests/e2e/cache-paginas.spec.ts espera que /api/me
// sea un 404), así que MEMBERS_ENABLED=1 vive solo aquí: otro servidor, en su puerto y con su
// copia del build (las páginas ISR llevan el entorno con el que se generaron).
// Arranca después del principal, sobre su misma base ya migrada.

/** Valores de prueba: ningún secreto real, y solo este servidor los lee. */
export const CUENTAS_E2E = {
  betterAuthSecret: 'secreto-e2e-de-cuentas-0123456789-abcdefghijklmnop',
  edgeSecret: 'edge-e2e-de-cuentas-0123456789-abcdefghijklmnopqrstuv',
  // Cloudflare documenta este secreto de Turnstile, que siempre aprueba, y el token de relleno
  // que acepta (https://developers.cloudflare.com/turnstile/troubleshooting/testing/).
  turnstileSecret: '1x0000000000000000000000000000000AA',
  turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
  kofiToken: 'ko-fi-e2e-de-cuentas',
}

/**
 * Dónde escribe el servidor los correos (`MEMBER_EMAIL_OUTBOX`, src/lib/members/email.ts). Sale
 * del puerto, para que el proceso principal y los workers de Playwright, que cargan la
 * configuración cada uno, lleguen a la misma carpeta. Fuera del repositorio.
 */
export const outboxDir = (port: number): string => join(tmpdir(), `ta-web-e2e-outbox-${port}`)

/** La copia del build de este servidor, dentro de la del de analítica (ya fuera de git). */
const DIST_DIR = '.next-analytics/cuentas'

export function cuentasWebServer({ port }: { port: number }): WebServer {
  const base = analyticsWebServer({ port })
  const outbox = outboxDir(port)
  return {
    ...base,
    // El build se copia otra vez: así el servidor de analítica, que ya corre, no comparte con
    // este ni las páginas guardadas ni la caché.
    command: `rm -rf ${outbox} && mkdir -p ${outbox} && node scripts/copy-build.ts .next ${DIST_DIR} && pnpm start --port ${port}`,
    env: {
      ...base.env,
      NEXT_DIST_DIR: DIST_DIR,
      // Sin analítica, como el principal.
      UMAMI_HOST: '',
      UMAMI_WEBSITE_ID: '',
      MEMBERS_ENABLED: '1',
      // El tablero de anuncios (C1), apagado en los demás servidores.
      BOARD_ENABLED: '1',
      // El intercambio de almas (C2), igual.
      TRADES_ENABLED: '1',
      // Todas las pruebas de cuentas se registran contra este servidor el mismo día: con el tope
      // por defecto (50, src/lib/members/sign-up-cap.ts) las últimas recibían un 403. Ninguna
      // prueba E2E mide el tope; lo cubren las de integración.
      MEMBERS_EMAIL_SIGNUPS_PER_DAY: '1000',
      // El regalo de Navidad depende del día: apagado, una cuenta nueva es gratis todo el año.
      MEMBERS_GIFT_DISABLED: '1',
      // Las donaciones de Ko-fi dan Premium (cuentas-apoyo.spec.ts).
      KOFI_WEBHOOK_TOKEN: CUENTAS_E2E.kofiToken,
      BETTER_AUTH_SECRET: CUENTAS_E2E.betterAuthSecret,
      BETTER_AUTH_URL: `http://localhost:${port}`,
      EDGE_SECRET: CUENTAS_E2E.edgeSecret,
      TURNSTILE_SECRET_KEY: CUENTAS_E2E.turnstileSecret,
      // El transporte falso: el servidor corre un build de producción, que solo lo permite con
      // E2E_OUTBOX_ALLOWED=1 (el único lugar donde se pone es este).
      MEMBER_EMAIL_OUTBOX: outbox,
      E2E_OUTBOX_ALLOWED: '1',
      // Sin proveedores OAuth (su frontera está simulada en las pruebas de integración) ni Resend.
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      DISCORD_CLIENT_ID: '',
      DISCORD_CLIENT_SECRET: '',
      RESEND_API_KEY: '',
    },
  } as WebServer
}
