import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { createRailwayContext, project, type RailwayContextInput } from 'railway/iac'
import { describe, expect, it } from 'vitest'

import railway, { DB_BACKUP_IMAGE, DB_BACKUP_SCRIPT } from '../../.railway/railway'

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
    expect(web.variables.RAILPACK_NODE_VERSION).toEqual({ type: 'literal', value: '24.22.3' })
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
    // Sin tipo, Railway usa el suyo por defecto, ON_FAILURE; así está en los dos entornos, y
    // declararlo hacía que cada `railway config plan` propusiera cambiarlo.
    expect(web.deploy.restartPolicyType).toBeUndefined()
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
      'BOARD_ENABLED',
      'LIVE_DISABLED',
      'TRADES_ENABLED',
      // El tope diario de altas con correo (src/lib/members/sign-up-cap.ts). Existe en
      // producción: sin declararla, un apply la borraría y el tope volvería a 50.
      'MEMBERS_EMAIL_SIGNUPS_PER_DAY',
      'MEMBERS_GIFT_DISABLED',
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

    // Sin declararlo, Railway no duerme el servicio; con false, cada plan proponía fijarlo.
    expect(web.deploy.sleepApplication).toBeUndefined()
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
    expect(job.variables.RAILPACK_NODE_VERSION).toEqual({ type: 'literal', value: '24.22.3' })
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

    // En producción no se declara: Railway no lo duerme, y con false cada plan proponía fijarlo.
    expect(db.deploy.sleepApplication).toBe(environment === 'dev' ? true : undefined)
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
    // La imagen va fijada por su resumen y trae curl: la copia no instala nada en cada corrida.
    expect(job?.source).toMatchObject({ type: 'image', image: DB_BACKUP_IMAGE })
    expect(DB_BACKUP_IMAGE).toMatch(/^[\w./-]+:17-[\w.-]+@sha256:[0-9a-f]{64}$/)
    expect(DB_BACKUP_SCRIPT).not.toContain('apt-get')
    expect(job?.deploy.cronSchedule).toBe('30 5 * * *')
    expect(job?.deploy.restartPolicyType).toBe('NEVER')
    // El script va entre comillas simples: dentro no puede haber ninguna.
    expect(DB_BACKUP_SCRIPT).not.toContain("'")
    expect(job?.deploy.startCommand).toBe(`sh -c '${DB_BACKUP_SCRIPT}'`)
    const start = DB_BACKUP_SCRIPT
    expect(start).toMatch(/pg_dump "\$DATABASE_URL" -Fc/)
    // Limpia antes de volcar: un volumen lleno no puede bloquear las copias siguientes. Borra
    // por número, no por fecha: si pg_dump falla días seguidos, las copias buenas se quedan.
    expect(RETENTION).not.toMatch(/-mtime/)
    expect(start).not.toMatch(/-delete|-exec/)
    expect(start.indexOf(RETENTION)).toBeGreaterThan(-1)
    expect(start.indexOf(RETENTION)).toBeLessThan(start.indexOf('pg_dump'))
    expect(start.indexOf('rm -f /backups/ta-web-*.dump.part')).toBeLessThan(
      start.indexOf('pg_dump'),
    )
    expect(job?.variables.DATABASE_URL).toEqual({
      type: 'reference',
      resource: 'database.Postgres',
      output: 'DATABASE_URL',
    })
    expect(job?.volumeAttachments).toEqual({
      'db-backups': expect.objectContaining({ volume: 'volume.db-backups', mountPath: '/backups' }),
    })
  })

  // El volumen está en el mismo proyecto que la base: borrar el proyecto o perder el volumen
  // se llevaría la base y todas sus copias. Cada copia sube además a un bucket de R2.
  it('sube cada copia a R2 con credenciales propias y avisa a Sentry con el DSN de la web', async () => {
    const job = await backupService('production')

    for (const name of [
      'BACKUP_S3_ENDPOINT',
      'BACKUP_S3_BUCKET',
      'BACKUP_S3_ACCESS_KEY_ID',
      'BACKUP_S3_SECRET_ACCESS_KEY',
    ]) {
      expect(job?.variables[name], name).toEqual({ type: 'preserve' })
    }
    expect(job?.variables.SENTRY_DSN).toEqual({
      type: 'reference',
      resource: 'service.web',
      output: 'SENTRY_DSN',
    })
  })

  describe('el script de la copia', () => {
    const DAY = 24 * 60 * 60 * 1000
    const dumpFrom = (days: number) => {
      const date = new Date(Date.now() - days * DAY).toISOString().slice(0, 10).replaceAll('-', '')
      return `ta-web-${date}T0530Z.dump`
    }
    const DSN = 'https://abc123@o42.ingest.us.sentry.io/4567'
    const ENV = {
      DATABASE_URL: 'postgres://u:p@db:5432/railway',
      SENTRY_DSN: DSN,
      BACKUP_S3_ENDPOINT: 'https://acct.r2.cloudflarestorage.com',
      BACKUP_S3_BUCKET: 'ta-db-backups',
      BACKUP_S3_ACCESS_KEY_ID: 'key-id',
      BACKUP_S3_SECRET_ACCESS_KEY: 'key-secret',
    }

    // Corre el script con pg_dump y curl falsos, que anotan sus argumentos. `earlier`
    // son copias que ya estaban en el volumen, por días de antigüedad; `stored`, las que ya
    // están en R2. `codes` es lo que contesta R2 a cada intento de subida (el último se repite):
    // un código HTTP, o `000` si se corta sin respuesta.
    function run(
      env: Record<string, string | undefined>,
      fail: {
        dump?: boolean
        codes?: string[]
        curl?: boolean
        firstHead?: boolean
        find?: boolean
      } = {},
      { earlier = [], stored = [] }: { earlier?: number[]; stored?: number[] } = {},
    ) {
      const root = mkdtempSync(path.join(tmpdir(), 'db-backup-run-'))
      const dir = path.join(root, 'backups')
      const bin = path.join(root, 'bin')
      const log = path.join(root, 'calls.log')
      mkdirSync(dir)
      mkdirSync(bin)
      for (const days of earlier) {
        const file = path.join(dir, dumpFrom(days))
        writeFileSync(file, 'dump')
        const time = new Date(Date.now() - days * DAY)
        utimesSync(file, time, time)
      }
      const stub = (name: string, body: string) => {
        writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`)
        chmodSync(path.join(bin, name), 0o755)
      }
      if (fail.find) stub('find', 'exit 1')
      stub('sleep', `echo "sleep $*" >> "${log}"`)
      stub(
        'pg_dump',
        [
          `echo "pg_dump $*" >> "${log}"`,
          'while [ "$#" -gt 0 ]; do [ "$1" = "-f" ] && out="$2"; shift; done',
          'echo dump > "$out"',
          fail.dump ? 'exit 1' : 'exit 0',
        ].join('\n'),
      )
      stub(
        'curl',
        [
          fail.curl ? 'exit 127' : '',
          `printf "curl" >> "${log}"; for a in "$@"; do printf " [%s]" "$a" >> "${log}"; done; echo >> "${log}"`,
          // La pregunta por una copia (HEAD) contesta su código, como `-w "%{http_code}"`.
          // Con `firstHead`, la primera pregunta no obtiene respuesta y las siguientes sí.
          fail.firstHead
            ? `case "$*" in *" -I "*) if [ -e "${root}/asked" ]; then printf 200; exit 0; fi; touch "${root}/asked"; printf 000; exit 28;; esac`
            : '',
          `case "$*" in *" -I "*) case "$*" in ${[...stored.map((days) => `*${dumpFrom(days)}*`), '*nunca*'].join('|')}) printf 200;; *) printf 404;; esac; exit 0;; esac`,
          `case "$*" in *aws-sigv4*) echo x >> "${root}/tries"; set -- ${(fail.codes ?? ['200']).join(' ')}`,
          `n=$(wc -l < "${root}/tries"); while [ "$n" -gt 1 ] && [ "$#" -gt 1 ]; do shift; n=$((n - 1)); done`,
          'printf "$1"; [ "$1" != 000 ] || exit 28;; esac',
          'exit 0',
        ].join('\n'),
      )
      const result = spawnSync('sh', ['-c', DB_BACKUP_SCRIPT.replaceAll('/backups', dir)], {
        env: { NODE_ENV: 'test', PATH: `${bin}:/usr/bin:/bin`, ...env },
        encoding: 'utf8',
      })
      const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []
      const files = readdirSync(dir)
      rmSync(root, { recursive: true, force: true })
      return { status: result.status, stderr: result.stderr, calls, files }
    }

    const isUpload = (call: string) => /\[(-T|--upload-file)\]/.test(call)
    const uploaded = (calls: string[]) =>
      calls.filter(isUpload).map((call) => /\/ta-db-backups\/([^\]]+)\]/.exec(call)?.[1])

    const checkIns = (calls: string[]) =>
      calls
        .filter((call) => call.includes('/cron/db-backup/'))
        .map((call) => JSON.parse(/\[--data\] \[(.*?)\]/.exec(call)?.[1] ?? 'null'))

    const statuses = (calls: string[]) =>
      checkIns(calls).map((checkIn: { status: string }) => checkIn.status)

    it('vuelca, sube la copia a R2 y avisa a Sentry de que salió bien', () => {
      const { status, stderr, calls, files } = run(ENV)

      expect(status, stderr).toBe(0)
      expect(files).toHaveLength(1)
      const [file] = files
      expect(file).toMatch(/^ta-web-\d{8}T\d{4}Z\.dump$/)
      const upload = calls.find(isUpload)
      expect(upload).toContain('[aws:amz:auto:s3]')
      expect(upload).toContain('[key-id:key-secret]')
      expect(upload).toContain(`[https://acct.r2.cloudflarestorage.com/ta-db-backups/${file}]`)
      expect(upload).toMatch(/\[(-T|--upload-file)\] \[[^\]]*\/backups\/ta-web-/)
      // El aviso va al endpoint de crons de Sentry que sale del DSN, con la agenda del cron:
      // Sentry crea el monitor con la primera llamada y avisa si un día no llega ninguna.
      // El primero dice que la corrida empezó: si se cuelga, el monitor también lo avisa.
      const checkIn = calls.find((call) => call.includes('/cron/db-backup/'))
      expect(checkIn).toContain('[https://o42.ingest.us.sentry.io/api/4567/cron/db-backup/abc123/]')
      expect(checkIns(calls)).toEqual(
        ['in_progress', 'ok'].map((status) =>
          expect.objectContaining({
            status,
            environment: 'production',
            monitor_config: expect.objectContaining({
              schedule: { type: 'crontab', value: '30 5 * * *' },
              timezone: 'UTC',
            }),
          }),
        ),
      )
      // Vuelca antes de nada, avisa de que está en marcha, sube y avisa al final.
      const order = calls.map((call) =>
        call.startsWith('pg_dump')
          ? 'dump'
          : isUpload(call)
            ? 'upload'
            : call.includes('/cron/')
              ? 'checkin'
              : 'other',
      )
      expect(order.filter((step) => step !== 'other')).toEqual([
        'dump',
        'checkin',
        'upload',
        'checkin',
      ])
    })

    it('si pg_dump falla, no sube nada, no deja el .part y avisa a Sentry del error', () => {
      const { status, calls, files } = run(ENV, { dump: true })

      expect(status).not.toBe(0)
      expect(files).toEqual([])
      expect(calls.some((call) => call.includes('--aws-sigv4'))).toBe(false)
      expect(statuses(calls)).toEqual(['in_progress', 'error'])
    })

    it('si la subida falla, se queda la copia del volumen y avisa a Sentry del error', () => {
      const { status, calls, files } = run(ENV, { codes: ['503'] })

      expect(status).not.toBe(0)
      expect(files).toHaveLength(1)
      expect(statuses(calls)).toEqual(['in_progress', 'error'])
    })

    it('sin las variables de R2 guarda la copia del volumen y avisa a Sentry del error', () => {
      const { status, calls, files } = run({ ...ENV, BACKUP_S3_BUCKET: undefined })

      expect(status).not.toBe(0)
      expect(files).toHaveLength(1)
      expect(files[0]).toMatch(/\.dump$/)
      expect(calls.some((call) => call.includes('--aws-sigv4'))).toBe(false)
      expect(statuses(calls)).toEqual(['in_progress', 'error'])
    })

    it('si curl no funciona, la copia del volumen ya está hecha', () => {
      const { status, stderr, calls, files } = run(ENV, { curl: true })

      expect(status).not.toBe(0)
      expect(files).toHaveLength(1)
      expect(files[0]).toMatch(/\.dump$/)
      expect(calls.some((call) => call.startsWith('curl'))).toBe(false)
      expect(stderr).toContain('No se pudo avisar a Sentry')
    })

    it('si pg_dump falla, sube igual las copias pendientes y avisa a Sentry del error', () => {
      const { status, calls, files } = run(ENV, { dump: true }, { earlier: [1] })

      expect(status).not.toBe(0)
      expect(files).toEqual([dumpFrom(1)])
      expect(uploaded(calls)).toEqual([dumpFrom(1)])
      expect(statuses(calls)).toEqual(['in_progress', 'error'])
    })

    it('sube la copia de hoy aunque no se puedan listar las anteriores', () => {
      const { status, calls, files } = run(ENV, { find: true })

      expect(status).toBe(0)
      expect(uploaded(calls)).toEqual(files)
    })

    it('sube también las copias de los dos días anteriores que no llegaron a R2, la de hoy primero', () => {
      const { status, stderr, calls } = run(ENV, {}, { earlier: [1, 2], stored: [1] })

      expect(status, stderr).toBe(0)
      expect(uploaded(calls)).toEqual([expect.not.stringMatching(dumpFrom(2)), dumpFrom(2)])
      expect(statuses(calls)).toEqual(['in_progress', 'ok'])
    })

    // En R2 cada copia dura 30 días desde que llega: subir una vieja alargaría la vida de los
    // datos borrados más allá de lo que dice la política de privacidad.
    it('no sube las copias de tres días o más', () => {
      const { status, calls } = run(ENV, {}, { earlier: [3.1, 9] })

      expect(status).toBe(0)
      expect(uploaded(calls)).toHaveLength(1)
    })

    // El candado de R2 rechaza subir otra vez una copia que ya está.
    it('no da error si la copia ya estaba en R2 y la pregunta no obtuvo respuesta', () => {
      const { status, stderr, calls } = run(ENV, { firstHead: true, codes: ['403'] })

      expect(status, stderr).toBe(0)
      expect(statuses(calls)).toEqual(['in_progress', 'ok'])
    })

    it('corta la subida que se queda parada', () => {
      const upload = run(ENV).calls.find(isUpload)

      expect(upload).toMatch(/\[--speed-limit\] \[\d+\] \[--speed-time\] \[\d+\]/)
    })

    // `100` es lo último que se lee de una subida que se corta tras el «Expect: 100-continue».
    it.each(['000', '100', '408', '429', '500', '503'])(
      'reintenta la subida tras un fallo pasajero (%s), esperando cada vez más',
      (code) => {
        const { status, stderr, calls } = run(ENV, { codes: [code, code, '200'] })

        expect(status, stderr).toBe(0)
        expect(calls.filter(isUpload)).toHaveLength(3)
        expect(calls.filter((call) => call.startsWith('sleep'))).toEqual(['sleep 1', 'sleep 2'])
        expect(statuses(calls)).toEqual(['in_progress', 'ok'])
      },
    )

    it('deja de reintentar a la sexta subida fallida', () => {
      const { status, calls } = run(ENV, { codes: ['503'] })

      expect(status).not.toBe(0)
      expect(calls.filter(isUpload)).toHaveLength(6)
    })

    // Repetir un rechazo no lo arregla: cada intento vuelve a subir la copia entera.
    it.each(['301', '400', '403', '409', '412'])(
      'no repite la subida que R2 rechaza (%s)',
      (code) => {
        const { status, stderr, calls } = run(ENV, { codes: [code] })

        expect(status).not.toBe(0)
        expect(calls.filter(isUpload)).toHaveLength(1)
        expect(stderr).toContain(`R2 respondió ${code}`)
        expect(statuses(calls)).toEqual(['in_progress', 'error'])
      },
    )

    // «En marcha» más tiempo que `max_runtime` ya es un aviso: el plazo cubre el peor caso: la de
    // hoy y las tres pendientes que caben en `-mtime -3` si el cron arranca unos minutos antes que
    // tres días atrás, cada una con sus preguntas (dos, de hasta cuatro intentos de un minuto) y
    // su subida.
    it('el monitor espera a la corrida más larga antes de darla por colgada', () => {
      const { calls } = run(ENV)
      const upload = Number(/end=\$\(\(\$\(date \+%s\) \+ (\d+)\)\)/.exec(DB_BACKUP_SCRIPT)?.[1])
      const longest = 4 * (upload / 60 + 2 * 4)

      expect(checkIns(calls)[0].monitor_config.max_runtime).toBeGreaterThan(longest)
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
