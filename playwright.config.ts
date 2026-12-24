import { defineConfig, devices } from '@playwright/test'

import { analyticsWebServer, appWebServers, loadE2eEnvFromFile } from './tests/e2e/app-server'
import { cuentasWebServer, outboxDir } from './tests/e2e/fixtures/cuentas-server'

loadE2eEnvFromFile()

// Puerto propio, para no reutilizar por error un `pnpm dev` abierto en el 3000.
const port = Number(process.env.E2E_PORT ?? 3100)
// El segundo servidor, con Umami encendido (tests/e2e/analitica.spec.ts). Sus pruebas leen
// la URL de E2E_ANALYTICS_URL: los workers heredan el entorno del proceso principal.
const analyticsPort = Number(process.env.E2E_ANALYTICS_PORT ?? port + 2)
process.env.E2E_ANALYTICS_URL = `http://localhost:${analyticsPort}`
// El tercero, con las cuentas de miembros encendidas (tests/e2e/cuentas-*.spec.ts): ahí y solo
// ahí MEMBERS_ENABLED=1, porque el resto de pruebas espera /api/me apagada. Sus pruebas leen la
// URL y la carpeta de correos del entorno, como las de analítica.
const accountsPort = Number(process.env.E2E_ACCOUNTS_PORT ?? port + 6)
process.env.E2E_ACCOUNTS_URL = `http://localhost:${accountsPort}`
process.env.E2E_OUTBOX_DIR = outboxDir(accountsPort)

// El servidor de cuentas dibuja el widget de Turnstile con la clave pública de pruebas de
// Cloudflare (siempre aprueba), la pareja del secreto de cuentas-server.ts. La clave sale del
// entorno del proceso al servir (src/components/members/entrar/entrar-server.ts), no del build que comparten los servidores.
const cuentasServer = cuentasWebServer({ port: accountsPort })
// El tope diario de altas con correo (sign-up-cap.ts, 50 por defecto) cuenta todas las de la base
// de pruebas: un fragmento con muchas pruebas de cuentas lo pasaba y el alta siguiente daba 403.
// Ninguna prueba E2E mira ese tope; su comportamiento lo prueba member-signup-cap.test.ts.
cuentasServer.env = {
  ...cuentasServer.env,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  MEMBERS_EMAIL_SIGNUPS_PER_DAY: '100000',
}

// Smoke tests contra un entorno desplegado (pnpm test:smoke): con SMOKE_BASE_URL no se
// arranca nada en local, ni build, ni migraciones, ni base. Solo se lee del entorno del
// proceso, nunca de .env, para no apuntar las pruebas a un despliegue sin querer.
const smokeBaseUrl = process.env.SMOKE_BASE_URL?.trim() || undefined
const baseURL = smokeBaseUrl ?? `http://localhost:${port}`

/** Las pruebas de cuentas de miembros: corren contra su propio servidor (`cuentas`). */
const CUENTAS = /cuentas(-[a-z0-9]+)?\.spec\.ts$/

/** Los archivos de pruebas que abren documentos del panel de Payload. */
const PANEL_DOCUMENTS = /panel(-[a-z0-9]+)?\.spec\.ts$/

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [
        ['github'],
        ['html', { open: 'never' }],
        ['./tests/e2e/flaky-reporter.ts', { label: smokeBaseUrl ? 'Smoke' : 'E2E' }],
      ]
    : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: [PANEL_DOCUMENTS, CUENTAS],
      use: { ...devices['Desktop Chrome'] },
    },
    // Payload bloquea el documento que una cuenta tiene abierto: dos archivos que abren el
    // mismo documento del panel con cuentas distintas, a la vez, se encuentran «Documento
    // bloqueado». Estos van de uno en uno (tests/unit/playwright-projects.test.ts).
    {
      name: 'panel',
      testMatch: PANEL_DOCUMENTS,
      workers: 1,
      use: { ...devices['Desktop Chrome'] },
    },
    // Las cuentas de miembros, contra el servidor con MEMBERS_ENABLED=1 y el correo en una
    // carpeta. Unas van por la API HTTP (`request`) y las de las pantallas de /entrar
    // (cuentas-entrar.spec.ts) con navegador.
    // En el smoke no hay servidor local: sus pruebas @smoke van contra la URL desplegada.
    {
      name: 'cuentas',
      testMatch: CUENTAS,
      use: { baseURL: smokeBaseUrl ?? `http://localhost:${accountsPort}` },
    },
  ],
  // E2E_DESIGN_CATALOG=1 abre el catálogo /sistema en el build de producción de las pruebas
  // (src/lib/dev-gate/design-catalog.ts). Nunca se pone en un entorno desplegado.
  webServer: smokeBaseUrl
    ? []
    : [
        ...appWebServers({ port, env: { E2E_DESIGN_CATALOG: '1' } }),
        analyticsWebServer({ port: analyticsPort }),
        cuentasServer,
      ],
})
