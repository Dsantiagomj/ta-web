import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { createRailwayContext, project, type RailwayContextInput } from 'railway/iac'
import { describe, expect, it } from 'vitest'

import railway from '../../.railway/railway'

/** La limpieza de db-backup: deja las 13 copias más nuevas, que con la de hoy son 14. */
const RETENTION = 'ls -1t /backups/ta-web-*.dump 2>/dev/null | tail -n +14 | xargs -r rm -f'

// La configuración de Railway (.railway/railway.ts) evaluada como la evalúa
// `railway config plan` para cada entorno, sin cuenta ni red.
async function webService(environment: string) {
  const ctx = createRailwayContext({ environment } as RailwayContextInput)
  const definition = await railway(ctx, project)
  expect(definition.name).toBe('ta-web')
  const web = (definition.resources ?? []).find(
    (resource) => 'address' in resource && resource.address === 'service.web',
  )
  expect(web, 'falta el servicio web').toBeDefined()
  return web as unknown as {
    source?: { type: string; repo?: string; branch?: string; checkSuites?: boolean }
    build: Record<string, unknown>
    deploy: Record<string, unknown>
    variables: Record<string, { type: string; value?: string }>
    cdn?: { enabled?: boolean; defaultTtlSeconds?: number } | null
  }
}

describe('la CDN de Railway', () => {
  // `railway config apply` apaga la CDN si el archivo no la declara, y sin ella cada visita
  // llega al servicio.
  it('producción la tiene encendida, con un día para lo que no trae Cache-Control', async () => {
    const web = await webService('production')

    expect(web.cdn).toEqual({ enabled: true, defaultTtlSeconds: 86400 })
  })

  it('dev no la tiene: duerme sin tráfico y nadie lo visita', async () => {
    const web = await webService('dev')

    expect(web.cdn ?? null).toBeNull()
  })
})

describe.each(['dev', 'production'])('servicio web en %s', (environment) => {
  it('compila con Railpack y pnpm build y arranca Next sin pnpm', async () => {
    const web = await webService(environment)

    expect(web.build).toMatchObject({ builder: 'RAILPACK', buildCommand: 'pnpm build' })
    // Con `pnpm start`, el proceso de pnpm se quedaba vivo solo para lanzar a Next: 0,14 GB
    // que Railway cobra (medido el 2026-12-03). Mismas opciones que `pnpm start`
    // (tests/unit/start-script.test.ts).
    expect(web.deploy.startCommand).toBe(
      'node --no-deprecation --max-semi-space-size=16 node_modules/next/dist/bin/next start',
    )
    expect(web.variables.MALLOC_ARENA_MAX).toEqual({ type: 'literal', value: '2' })
    // Node 24, el de .nvmrc y engines; explícito para que Railpack no elija otro.
    expect(web.variables.RAILPACK_NODE_VERSION).toEqual({ type: 'literal', value: '24.22.2' })
  })

  it('migra antes de cada despliegue, con plazo, tras esperar a la base', async () => {
    const web = await webService(environment)

    // La base de dev duerme: el pre-deploy espera a que despierte (scripts/wait-for-db.ts).
    expect(web.deploy.preDeployCommand).toEqual(['pnpm migrate:deploy'])
    expect(web.deploy.preDeployTimeoutSeconds).toBeGreaterThan(0)
  })

  it('espera a /api/health y reinicia si el proceso cae', async () => {
    const web = await webService(environment)

    expect(web.deploy.healthcheckPath).toBe('/api/health')
    expect(web.deploy.healthcheckTimeout).toBeGreaterThanOrEqual(30)
    expect(web.deploy.healthcheckTimeout).toBeLessThanOrEqual(300)
    expect(web.deploy.restartPolicyType).toBe('ON_FAILURE')
    expect(web.deploy.restartPolicyMaxRetries).toBeGreaterThan(0)
  })

  it('corre en US East (Virginia)', async () => {
    const web = await webService(environment)

    expect(web.deploy.multiRegionConfig).toEqual({ 'us-east4-eqdc4a': { numReplicas: 1 } })
  })

  it('los secretos nunca están en el archivo: se conservan los de Railway', async () => {
    const web = await webService(environment)

    for (const name of [
      'PAYLOAD_SECRET',
      'NEXT_PUBLIC_SITE_URL',
      // El host del panel (src/lib/site/panel-host.ts): sin declararla, un apply la borraría.
      'PANEL_URL',
      'S3_ENDPOINT',
      'S3_BUCKET',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'MEDIA_BASE_URL',
      // `railway config apply` borra las variables que no están aquí.
      'SENTRY_DSN',
      'SENTRY_AUTH_TOKEN',
      'RESEND_WEBHOOK_SECRET',
      // Cuentas de miembro (cuentas-premium, OPS-1): sin declararlas, un apply las borraría.
      'BETTER_AUTH_SECRET',
      'BETTER_AUTH_URL',
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
      'DISCORD_CLIENT_ID',
      'DISCORD_CLIENT_SECRET',
      'RESEND_API_KEY',
      'MEMBER_EMAIL_FROM',
      'TURNSTILE_SECRET_KEY',
      'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
      'EDGE_SECRET',
      'MEMBERS_ENABLED',
      'MEMBERS_BETA',
      'MEMBERS_BETA_EMAILS',
    ]) {
      expect(web.variables[name], name).toEqual({ type: 'preserve' })
    }
  })

  // La base es el Postgres del mismo proyecto, por la red privada. Sin pooler, no hay URL
  // directa aparte para las migraciones: `pnpm migrate` usa DATABASE_URL.
  it('se conecta al Postgres del proyecto, sin URL directa aparte', async () => {
    const web = await webService(environment)

    expect(web.variables.DATABASE_URL).toEqual({
      type: 'reference',
      resource: 'database.Postgres',
      output: 'DATABASE_URL',
    })
    expect(web.variables.DATABASE_URL_DIRECT).toBeUndefined()
  })
})

describe('dev', () => {
  // Los PR ya pasan el mismo CI antes de entrar (rebase, historia lineal). Esperar otra
  // vez a los checks de GitHub sobre main solo retrasaba el despliegue.
  it('despliega cada push a main sin esperar al CI de main', async () => {
    const web = await webService('dev')

    expect(web.source).toMatchObject({
      type: 'github',
      repo: 'Dsantiagomj/ta-web',
      branch: 'main',
      checkSuites: false,
    })
  })

  it('marca el entorno como dev y ya no declara credenciales de basic auth', async () => {
    const web = await webService('dev')

    expect(web.variables.APP_ENV).toEqual({ type: 'literal', value: 'dev' })
    expect(web.variables.DEV_BASIC_AUTH_USER).toBeUndefined()
    expect(web.variables.DEV_BASIC_AUTH_PASSWORD).toBeUndefined()
  })

  it('duerme sin tráfico (Serverless): sin uso, dev no gasta memoria', async () => {
    const web = await webService('dev')

    expect(web.deploy.sleepApplication).toBe(true)
  })

  it('no tiene la tarea semanal: su token de R2 es de solo lectura y no puede crear media', async () => {
    const ctx = createRailwayContext({ environment: 'dev' } as RailwayContextInput)
    const definition = await railway(ctx, project)
    const addresses = (definition.resources ?? []).map((resource) =>
      'address' in resource ? resource.address : undefined,
    )

    expect(addresses).toEqual(['database.Postgres', 'service.web'])
  })

  it('no declara Umami ni los anuncios: en dev están apagados', async () => {
    const web = await webService('dev')

    expect(web.variables.UMAMI_HOST).toBeUndefined()
    expect(web.variables.UMAMI_WEBSITE_ID).toBeUndefined()
    expect(web.variables.ADS_ENABLED).toBeUndefined()
  })

  it('no declara el token del vaciado de la CDN: dev no tiene CDN', async () => {
    const web = await webService('dev')

    expect(web.variables.CDN_PURGE_TOKEN).toBeUndefined()
  })
})

describe('production', () => {
  it('no se conecta a GitHub: solo despliega el workflow de release', async () => {
    const web = await webService('production')

    expect(web.source).toBeUndefined()
  })

  it('nunca duerme: la primera visita no espera un arranque en frío', async () => {
    const web = await webService('production')

    expect(web.deploy.sleepApplication).toBe(false)
  })

  it('no se marca como dev y conserva el commit y la versión que fija el release', async () => {
    const web = await webService('production')

    expect(web.variables.APP_ENV).toBeUndefined()
    expect(web.variables.DEV_BASIC_AUTH_USER).toBeUndefined()
    expect(web.variables.GIT_COMMIT_SHA).toEqual({ type: 'preserve' })
    expect(web.variables.APP_VERSION).toEqual({ type: 'preserve' })
  })

  it('conserva la URL y el ID de Umami y el interruptor de los anuncios, que se fijan a mano en Railway', async () => {
    const web = await webService('production')

    expect(web.variables.UMAMI_HOST).toEqual({ type: 'preserve' })
    expect(web.variables.UMAMI_WEBSITE_ID).toEqual({ type: 'preserve' })
    expect(web.variables.ADS_ENABLED).toEqual({ type: 'preserve' })
  })

  it('conserva el token con el que guardar en el panel vacía el HTML de la CDN', async () => {
    const web = await webService('production')

    expect(web.variables.CDN_PURGE_TOKEN).toEqual({ type: 'preserve' })
  })
})

it('cualquier otro entorno falla en vez de adivinar', async () => {
  const ctx = createRailwayContext({ environment: 'staging' } as RailwayContextInput)
  await expect(async () => railway(ctx, project)).rejects.toThrow(/staging/)
})

// La tarea semanal que trae de DofusDB los datos del juego (pnpm data:refresh): un servicio
// cron aparte, solo en producción. No tiene fuente de GitHub, así que la despliega el workflow
// de release con el mismo commit que la web (tests/unit/release-workflow.test.ts).
async function gameDataService(environment: string) {
  const ctx = createRailwayContext({ environment } as RailwayContextInput)
  const definition = await railway(ctx, project)
  const job = (definition.resources ?? []).find(
    (resource) => 'address' in resource && resource.address === 'service.game-data',
  )
  expect(job, 'falta el servicio game-data').toBeDefined()
  return job as unknown as {
    source?: { type: string; repo?: string; branch?: string; checkSuites?: boolean }
    build: Record<string, unknown>
    deploy: Record<string, unknown>
    variables: Record<string, { type: string; value?: string; resource?: string; output?: string }>
  }
}

describe.each(['production'])('tarea semanal de los datos del juego en %s', (environment) => {
  it('corre pnpm data:refresh --schedule una vez por semana, el miércoles a las 05:00 UTC (medianoche en Colombia)', async () => {
    const job = await gameDataService(environment)

    expect(job.deploy.startCommand).toBe('pnpm data:refresh --schedule')
    expect(job.deploy.cronSchedule).toBe('0 5 * * 3')
  })

  it('no reintenta un fallo ni se queda encendida: la siguiente semana o el panel lo repiten', async () => {
    const job = await gameDataService(environment)

    expect(job.deploy.restartPolicyType).toBe('NEVER')
    expect(job.deploy.healthcheckPath).toBeUndefined()
    // Las migraciones las corre la web antes de desplegar; la tarea no migra.
    expect(job.deploy.preDeployCommand).toBeUndefined()
  })

  it('compila con Railpack sin el build de Next, que no usa, y corre junto a la web', async () => {
    const job = await gameDataService(environment)

    expect(job.build.builder).toBe('RAILPACK')
    expect(job.build.buildCommand).not.toMatch(/pnpm build/)
    expect(job.variables.RAILPACK_NODE_VERSION).toEqual({ type: 'literal', value: '24.22.2' })
    expect(job.deploy.multiRegionConfig).toEqual({ 'us-east4-eqdc4a': { numReplicas: 1 } })
  })

  it('usa los secretos de la web por referencia: ninguno nuevo que crear a mano', async () => {
    const job = await gameDataService(environment)

    expect(job.variables.DATABASE_URL).toEqual({
      type: 'reference',
      resource: 'database.Postgres',
      output: 'DATABASE_URL',
    })
    for (const name of [
      'PAYLOAD_SECRET',
      'NEXT_PUBLIC_SITE_URL',
      'S3_ENDPOINT',
      'S3_BUCKET',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'MEDIA_BASE_URL',
      'SENTRY_DSN',
    ]) {
      expect(job.variables[name], name).toEqual({
        type: 'reference',
        resource: 'service.web',
        output: name,
      })
    }
  })
})

describe('tarea semanal en producción', () => {
  it('no se conecta a GitHub: la despliega el workflow de release, como la web', async () => {
    const job = await gameDataService('production')

    expect(job.source).toBeUndefined()
  })

  it('no se marca como dev y reporta a Sentry con el commit que fija el release en la web', async () => {
    const job = await gameDataService('production')

    expect(job.variables.APP_ENV).toBeUndefined()
    expect(job.variables.GIT_COMMIT_SHA).toEqual({
      type: 'reference',
      resource: 'service.web',
      output: 'GIT_COMMIT_SHA',
    })
  })
})

describe.each(['dev', 'production'])('base de datos en %s', (environment) => {
  // La base vive en Railway junto a la web (antes, en Neon): Postgres 17, como la base local
  // de `pnpm db:dev` y la de CI, en la región de la web.
  it('declara un Postgres 17 en la región de la web', async () => {
    const ctx = createRailwayContext({ environment } as RailwayContextInput)
    const definition = await railway(ctx, project)
    const db = (definition.resources ?? []).find(
      (resource) => 'address' in resource && resource.address === 'database.Postgres',
    ) as unknown as { engine: string; image: string; output: string; deploy?: unknown }

    expect(db, 'falta la base Postgres').toBeDefined()
    expect(db.engine).toBe('postgres')
    expect(db.image).toBe('ghcr.io/railwayapp-templates/postgres-ssl:17')
    expect(db.output).toBe('DATABASE_URL')
    expect(db.deploy).toMatchObject({
      multiRegionConfig: { 'us-east4-eqdc4a': { numReplicas: 1 } },
    })
  })

  // dev duerme con su web: sin visitas, la base de dev no gasta memoria. Producción nunca.
  it(`${environment === 'dev' ? 'duerme' : 'nunca duerme'} sin tráfico`, async () => {
    const ctx = createRailwayContext({ environment } as RailwayContextInput)
    const definition = await railway(ctx, project)
    const db = (definition.resources ?? []).find(
      (resource) => 'address' in resource && resource.address === 'database.Postgres',
    ) as unknown as { deploy: { sleepApplication?: boolean } }

    expect(db.deploy.sleepApplication).toBe(environment === 'dev')
  })
})

describe('copias de la base', () => {
  // Railway le dio 5000 MB al crearlo. Sin tamaño en el archivo, `railway config plan`
  // proponía `config.sizeMB (5000 → null)` en cada apply de producción.
  it('declara el volumen db-backups con el tamaño que tiene en Railway', async () => {
    const ctx = createRailwayContext({ environment: 'production' } as RailwayContextInput)
    const definition = await railway(ctx, project)
    const backups = (definition.resources ?? []).find(
      (resource) => 'address' in resource && resource.address === 'volume.db-backups',
    ) as unknown as { config?: { sizeMB?: number | null } } | undefined

    expect(backups, 'falta el volumen db-backups').toBeDefined()
    expect(backups?.config?.sizeMB).toBe(5000)
  })

  async function backupService(environment: string) {
    const ctx = createRailwayContext({ environment } as RailwayContextInput)
    const definition = await railway(ctx, project)
    return (definition.resources ?? []).find(
      (resource) => 'address' in resource && resource.address === 'service.db-backup',
    ) as unknown as
      | {
          source?: { type: string; image?: string }
          deploy: Record<string, unknown>
          variables: Record<string, { type: string; resource?: string; output?: string }>
          volumeAttachments?: Record<string, { volume: string; mountPath: string }>
        }
      | undefined
  }

  // En Hobby, Railway no hace copias de los volúmenes (son del plan Pro): una tarea diaria
  // guarda un pg_dump de la base en su propio volumen y se queda con los 14 más nuevos.
  it('producción guarda un pg_dump diario en su propio volumen', async () => {
    const job = await backupService('production')

    expect(job, 'falta el servicio db-backup').toBeDefined()
    expect(job?.source).toMatchObject({ type: 'image', image: 'postgres:17' })
    expect(job?.deploy.cronSchedule).toBe('30 5 * * *')
    expect(job?.deploy.restartPolicyType).toBe('NEVER')
    expect(job?.deploy.startCommand).toMatch(/pg_dump "\$DATABASE_URL" -Fc/)
    const start = String(job?.deploy.startCommand)
    // Limpia antes de volcar: un volumen lleno no puede bloquear las copias siguientes. Borra
    // por número, no por fecha: si pg_dump falla días seguidos, las copias buenas se quedan.
    expect(start).not.toMatch(/-mtime/)
    expect(start.indexOf(RETENTION)).toBeGreaterThan(-1)
    expect(start.indexOf(RETENTION)).toBeLessThan(start.indexOf('pg_dump'))
    expect(start.indexOf('rm -f /backups/ta-web-*.dump.part')).toBeLessThan(
      start.indexOf('pg_dump'),
    )
    // Un volcado fallido no deja su .part.
    expect(start).toMatch(/trap "rm -f \$f\.part" EXIT/)
    expect(job?.variables.DATABASE_URL).toEqual({
      type: 'reference',
      resource: 'database.Postgres',
      output: 'DATABASE_URL',
    })
    expect(job?.volumeAttachments).toEqual({
      'db-backups': expect.objectContaining({ volume: 'volume.db-backups', mountPath: '/backups' }),
    })
  })

  it('la limpieza deja las 13 copias más nuevas y no borra nada en días de fallo', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'db-backups-'))
    try {
      const retention = RETENTION.replaceAll('/backups', dir)
      const dump = (day: number) => {
        const file = path.join(dir, `ta-web-202611${String(day).padStart(2, '0')}T0530Z.dump`)
        writeFileSync(file, '')
        const time = new Date(Date.UTC(2026, 10, day, 5, 30))
        utimesSync(file, time, time)
      }
      const left = () => readdirSync(dir).sort()
      for (let day = 1; day <= 20; day++) dump(day)

      execFileSync('sh', ['-c', `set -eu; ${retention}`])
      expect(left()).toHaveLength(13)
      expect(left()[0]).toBe('ta-web-20261108T0530Z.dump')

      // Días seguidos con pg_dump fallando: no llega ninguna copia nueva y no se borra nada.
      for (let run = 0; run < 20; run++) execFileSync('sh', ['-c', `set -eu; ${retention}`])
      expect(left()).toHaveLength(13)

      // Sin ninguna copia (el primer día) tampoco falla.
      rmSync(dir, { recursive: true })
      mkdirSync(dir)
      execFileSync('sh', ['-c', `set -eu; ${retention}`])
      expect(left()).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('dev no la tiene: su base es una copia de producción', async () => {
    expect(await backupService('dev')).toBeUndefined()
  })
})
