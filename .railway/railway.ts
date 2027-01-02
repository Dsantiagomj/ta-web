import {
  database,
  defineRailway,
  github,
  image,
  preserve,
  project,
  ref,
  service,
  volume,
} from 'railway/iac'

// Infraestructura como código de Railway (docs/legacy/infra.md). Railway no la lee al
// desplegar: se aplica a mano, una vez por entorno, con `railway config plan` y
// `railway config apply`.
//
// Los secretos nunca van aquí: preserve() conserva el valor que ya tiene Railway y no
// crea nada, así que hay que crearlos en el panel. Toda variable de Railway se declara
// aquí antes de crearla: `railway config apply` borra las que no estén (docs/legacy/infra.md,
// sección 9).
//
// La versión de Node sale de .nvmrc, igual que en la CI. No se declara RAILPACK_NODE_VERSION:
// Railpack la lee, pero después .nvmrc la sustituye.

const REPO = 'Dsantiagomj/ta-web'
// US East (Virginia).
const REGION = 'us-east4-eqdc4a'

const ENVIRONMENTS = ['dev', 'production'] as const

export default defineRailway((ctx) => {
  const environment = ctx.environment
  if (!ENVIRONMENTS.includes(environment as (typeof ENVIRONMENTS)[number])) {
    throw new Error(
      `Entorno de Railway desconocido: "${environment}". Solo existen ${ENVIRONMENTS.join(' y ')}.`,
    )
  }
  const dev = environment === 'dev'

  // La base de datos, en el mismo proyecto que la web (hasta el 2026-12-04 estaba en Neon).
  // Postgres 17, como la base local de `pnpm db:dev` y la de CI; la imagen de Railway por
  // defecto es la 18. La web y la tarea semanal llegan a ella por la red privada
  // (${{Postgres.DATABASE_URL}}), sin salida que pagar.
  const db = database('Postgres', 'postgres', {
    image: 'ghcr.io/railwayapp-templates/postgres-ssl:17',
    output: 'DATABASE_URL',
    defaultMountPath: '/var/lib/postgresql/data',
    region: REGION,
  })
  // La base de dev duerme con su web (Serverless): cuando la web duerme cierra sus
  // conexiones, y la siguiente conexión por la red privada la despierta. database() solo
  // acepta la región como opción de despliegue, así que el resto se añade aquí. En
  // producción no se declara: Railway no duerme lo que no lo pide, y con `false` cada
  // `railway config plan` proponía fijarlo.
  const postgres = { ...db, deploy: { ...db.deploy, ...(dev ? { sleepApplication: true } : {}) } }

  const web = service('web', {
    // dev despliega cada push a main sin esperar a los checks de GitHub: el PR ya pasó
    // el mismo CI antes de entrar. production no tiene fuente de GitHub: solo despliega
    // el workflow de release con `railway up`, detrás de la aprobación del entorno
    // production de GitHub y de Pruebas en el commit.
    ...(dev ? { source: github(REPO, { branch: 'main', checkSuites: false }) } : {}),
    build: { builder: 'RAILPACK', buildCommand: 'pnpm build' },
    // Next sin pnpm delante: con `pnpm start`, el proceso de pnpm se quedaba vivo solo para
    // lanzarlo, 0,14 GB que Railway cobra. Las opciones son las de `pnpm start` (package.json):
    // sin avisos de funciones obsoletas y con el espacio de objetos nuevos de V8 limitado.
    start: 'node --no-deprecation --max-semi-space-size=16 node_modules/next/dist/bin/next start',
    // Migraciones antes de cada despliegue; si fallan, el despliegue se para y la versión
    // anterior sigue sirviendo. Antes espera hasta 2 minutos a que la base conteste: la de dev
    // duerme con su web, y la migración la despertaba y se rendía antes de que arrancara
    // (scripts/wait-for-db.ts).
    preDeploy: 'pnpm migrate:deploy',
    // /api/health solo dice que el proceso responde y que ya preparó su caché, un minuto como
    // mucho (src/lib/site/warm-up.ts); nunca toca la base. Una base caída
    // ya para el despliegue en el pre-deploy: `pnpm migrate:deploy` falla si la base no contesta en 2 minutos.
    healthcheck: '/api/health',
    healthcheckTimeout: 120,
    // Una sola: los avisos en vivo viven en la memoria del proceso, y con dos no llegarían a quien
    // está conectado a la otra (src/lib/live/hub.ts).
    replicas: { [REGION]: 1 },
    // La CDN de Railway guarda las páginas y los archivos estáticos de producción: lo que
    // sirve de su copia no llega al servicio ni cobra salida. Un día para lo que no trae
    // Cache-Control propio. Tiene que estar aquí: `railway config apply` la apaga si falta.
    ...(dev ? {} : { cdn: { enabled: true, defaultTtlSeconds: 86400 } }),
    deploy: {
      // Un `payload migrate` colgado no deja el despliegue en marcha para siempre.
      preDeployTimeoutSeconds: 600,
      // Sin restartPolicyType: Railway usa el suyo por defecto, ON_FAILURE, y así está en los
      // dos entornos. Declararlo hacía que cada `railway config plan` propusiera fijarlo.
      restartPolicyMaxRetries: 5,
      // dev duerme tras unos minutos sin tráfico (Serverless) y la primera visita lo
      // despierta: sin uso, no gasta memoria. Nada puede tocarlo cada pocos minutos, o no
      // duerme nunca: por eso dev no tiene monitor de Better Stack. Producción no lo declara
      // (Railway no duerme lo que no lo pide), por lo mismo que restartPolicyType.
      ...(dev ? { sleepApplication: true } : {}),
    },
    env: {
      // glibc crea hasta ocho arenas de malloc por núcleo y no devuelve al sistema lo que
      // queda suelto en cada una: el proceso de Next ocupaba 970 MB con 160-310 MB de heap.
      MALLOC_ARENA_MAX: '2',
      // Sin pooler delante: las migraciones usan la misma URL que la app.
      DATABASE_URL: ref(postgres, 'DATABASE_URL'),
      PAYLOAD_SECRET: preserve(),
      NEXT_PUBLIC_SITE_URL: preserve(),
      // El origen del panel (https://panel.torrentearcano.com en producción; vacía en dev): con
      // ella, /admin y la API de cuentas del panel salen del host público (src/lib/site/panel-host.ts).
      PANEL_URL: preserve(),
      S3_ENDPOINT: preserve(),
      S3_BUCKET: preserve(),
      S3_ACCESS_KEY_ID: preserve(),
      S3_SECRET_ACCESS_KEY: preserve(),
      MEDIA_BASE_URL: preserve(),
      // Errores del servidor a Sentry (src/instrumentation.ts). Sin ella, Sentry no arranca.
      SENTRY_DSN: preserve(),
      // Sube los source maps a Sentry durante el build (next.config.ts). Sin ella, no se suben.
      SENTRY_AUTH_TOKEN: preserve(),
      // Firma del webhook de Resend (/api/correo/webhook, OPS-4). Sin ella, la ruta responde 404.
      RESEND_WEBHOOK_SECRET: preserve(),
      // Cuentas de miembro (cuentas-premium, OPS-1). Se fijan a mano en Railway; sin declararlas
      // aquí, `railway config apply` las borraría. MEMBERS_ENABLED apaga o enciende las cuentas.
      BETTER_AUTH_SECRET: preserve(),
      BETTER_AUTH_URL: preserve(),
      GOOGLE_CLIENT_ID: preserve(),
      GOOGLE_CLIENT_SECRET: preserve(),
      DISCORD_CLIENT_ID: preserve(),
      DISCORD_CLIENT_SECRET: preserve(),
      RESEND_API_KEY: preserve(),
      MEMBER_EMAIL_FROM: preserve(),
      TURNSTILE_SECRET_KEY: preserve(),
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: preserve(),
      EDGE_SECRET: preserve(),
      MEMBERS_ENABLED: preserve(),
      MEMBERS_BETA: preserve(),
      MEMBERS_BETA_EMAILS: preserve(),
      // El tablero de anuncios (src/lib/board/flag.ts): 1 lo enciende. Vacía, no existe.
      BOARD_ENABLED: preserve(),
      // Los avisos en vivo (src/lib/live/flag.ts): 1 los apaga, y el tablero sigue. Vacía, encendidos.
      LIVE_DISABLED: preserve(),
      // El intercambio de almas (src/lib/trades/flag.ts): 1 lo enciende. Vacía, no existe.
      TRADES_ENABLED: preserve(),
      // El tope diario de altas con correo y contraseña (src/lib/members/sign-up-cap.ts). Vacía,
      // vale 50.
      MEMBERS_EMAIL_SIGNUPS_PER_DAY: preserve(),
      // 1 apaga antes de su fecha el regalo de Navidad (src/lib/members/gift.ts).
      MEMBERS_GIFT_DISABLED: preserve(),
      // El token de los avisos de Ko-fi (src/lib/support): con él, sus donaciones dan Premium.
      KOFI_WEBHOOK_TOKEN: preserve(),
      ...(dev
        ? {
            // Público pero sin indexar: noindex y robots.txt que prohíbe rastrear.
            APP_ENV: 'dev',
          }
        : {
            // `railway up` no trae RAILWAY_GIT_COMMIT_SHA: el workflow de release fija
            // aquí el commit de la etiqueta antes de desplegar.
            GIT_COMMIT_SHA: preserve(),
            // La versión de la etiqueta, que muestra /api/health. También la fija el
            // workflow de release.
            APP_VERSION: preserve(),
            // La analítica sin cookies (src/lib/analytics/umami.ts): la URL de Umami y el ID
            // de la web en Umami. Sin las dos, no se cuenta nada. En dev nunca se enciende.
            UMAMI_HOST: preserve(),
            UMAMI_WEBSITE_ID: preserve(),
            // Los anuncios (src/lib/ads/ads.ts): 1 los enciende. Se fija a mano en Railway cuando
            // el mensaje de consentimiento de AdSense está publicado. En dev nunca se encienden.
            ADS_ENABLED: preserve(),
            // Token del proyecto de Railway (entorno production) con el que guardar en el panel
            // vacía el HTML de la CDN (src/lib/site/cdn-purge.ts). dev no tiene CDN.
            CDN_PURGE_TOKEN: preserve(),
          }),
    },
  })

  // dev lee las imágenes del bucket de producción con un token de solo lectura, así que no
  // puede crear media: la tarea semanal solo existe en producción.
  if (dev) return project('ta-web', { resources: [postgres, web] })

  // La tarea semanal que trae los datos del juego de la última versión de dofusdude (pnpm data:refresh, que deja su
  // fila en «Refrescos de datos»). Railway arranca el contenedor a su hora, corre el comando y
  // lo apaga: entre una vez y otra no gasta nada, y la base no recibe consultas. No tiene fuente de
  // GitHub: el workflow de release sube el mismo commit que a la web con
  // `railway up --service game-data`, después de que la web migre.
  // Los secretos son referencias a los de la web (${{web.X}}) y la base es la del proyecto:
  // no hay ninguno nuevo que crear.
  const gameData = service('game-data', {
    // payload run transpila los scripts al vuelo: el build de Next no hace falta.
    build: {
      builder: 'RAILPACK',
      buildCommand: 'echo "Sin build de Next: esta tarea solo corre pnpm data:refresh"',
    },
    start: 'pnpm data:refresh --schedule',
    replicas: { [REGION]: 1 },
    deploy: {
      // Los miércoles a las 05:00 UTC, medianoche en Colombia (06:00 o 07:00 en Madrid):
      // Ankama suele parchear el martes. Una vez por semana. Media hora antes del pg_dump de
      // db-backup (05:30 UTC); el volcado es una foto coherente aunque el refresco siga.
      cronSchedule: '0 5 * * 3',
      // Cada descarga se reintenta alrededor de un minuto (src/lib/dofusdude/release.ts); si aun
      // así falla, el contenedor no se reinicia: queda en «Refrescos de datos» y lo repite la
      // semana siguiente o el botón del panel.
      restartPolicyType: 'NEVER',
    },
    env: {
      DATABASE_URL: ref(postgres, 'DATABASE_URL'),
      PAYLOAD_SECRET: web.env.PAYLOAD_SECRET,
      NEXT_PUBLIC_SITE_URL: web.env.NEXT_PUBLIC_SITE_URL,
      S3_ENDPOINT: web.env.S3_ENDPOINT,
      S3_BUCKET: web.env.S3_BUCKET,
      S3_ACCESS_KEY_ID: web.env.S3_ACCESS_KEY_ID,
      S3_SECRET_ACCESS_KEY: web.env.S3_SECRET_ACCESS_KEY,
      MEDIA_BASE_URL: web.env.MEDIA_BASE_URL,
      SENTRY_DSN: web.env.SENTRY_DSN,
      // El release de Sentry de los errores de la tarea: el commit que el workflow de
      // release fija en la web antes de desplegar las dos. ref() porque el tipo de
      // web.env solo conoce las variables que la web declara en los dos entornos.
      GIT_COMMIT_SHA: ref(web, 'GIT_COMMIT_SHA'),
    },
  })

  // Copias de la base: en Hobby, Railway no copia los volúmenes (las copias son del plan
  // Pro). Cada día a las 05:30 UTC esta tarea guarda un pg_dump de la base en su propio
  // volumen, se queda con las 14 más nuevas y sube cada una a un bucket de R2 fuera de
  // Railway; al empezar a subir y al terminar avisa a un monitor de crons de Sentry (DB_BACKUP_SCRIPT, abajo).
  // Restaurar: docs/legacy/infra.md («Database backups»).
  // 5000 MB, el tamaño que Railway le dio al crearlo: sin él, cada `railway config plan`
  // proponía cambiarlo a null.
  const backups = volume('db-backups', { region: REGION, sizeMB: 5000 })
  const dbBackup = service('db-backup', {
    source: image(DB_BACKUP_IMAGE),
    start: `sh -c '${DB_BACKUP_SCRIPT}'`,
    replicas: { [REGION]: 1 },
    deploy: { cronSchedule: DB_BACKUP_CRON, restartPolicyType: 'NEVER' },
    volumeMounts: { '/backups': backups },
    env: {
      DATABASE_URL: ref(postgres, 'DATABASE_URL'),
      // El bucket de R2 de las copias y un token limitado a él. El bucket tiene un candado
      // de 30 días (nadie puede borrar ni sobrescribir una copia antes) y una regla que las
      // borra a los 30 días.
      BACKUP_S3_ENDPOINT: preserve(),
      BACKUP_S3_BUCKET: preserve(),
      BACKUP_S3_ACCESS_KEY_ID: preserve(),
      BACKUP_S3_SECRET_ACCESS_KEY: preserve(),
      // El aviso a Sentry sale del DSN de la web: ningún secreto nuevo.
      SENTRY_DSN: web.env.SENTRY_DSN,
    },
  })

  return project('ta-web', { resources: [postgres, web, gameData, backups, dbBackup] })
})

/** La hora de la copia diaria (UTC). También es la agenda del monitor de Sentry. */
export const DB_BACKUP_CRON = '30 5 * * *'

/**
 * La imagen de db-backup: la oficial de Postgres 17 (el pg_dump de la versión de la base) con
 * curl. De ella solo se usan esos dos programas: el comando de arranque sustituye al suyo. El
 * resumen (sha256) la deja fija: nadie puede cambiar lo que corre con las credenciales de la
 * base. Cómo cambiarla: docs/legacy/infra.md («Database backups»).
 */
export const DB_BACKUP_IMAGE =
  'prodrigestivill/postgres-backup-local:17-debian-8cdc61e@sha256:a45a0dde69308e0d0934806699989779182d8c3d13a7416aa12350e39fdd0ca7'

/**
 * El script de db-backup. Va dentro de `sh -c '...'`, así que no puede llevar comillas
 * simples.
 *
 * - La copia del volumen va primero: ni la red ni las variables de R2 pueden impedirla.
 * - Limpia antes de volcar: un volumen lleno no puede bloquear las copias siguientes, y un
 *   volcado fallido no deja su .part. Borra por número y no por fecha: si pg_dump falla días
 *   seguidos, no llega ninguna copia nueva y no se borra ninguna de las buenas.
 * - Sube a R2 (S3 con firma SigV4 de curl) la copia de hoy y las de menos de tres días que
 *   no llegaron. Las más viejas no: en R2 cada una dura 30 días desde que llega, y la
 *   política de privacidad promete un máximo. Una subida que falla por algo pasajero se
 *   reintenta, y una parada un minuto se corta. Si aun así falla, la del volumen queda y lo
 *   intentan las dos corridas siguientes.
 * - Avisa a Sentry dos veces: `in_progress` tras volcar y, al salir, `ok` si todo salió bien o
 *   `error` si algo falló. Si la tarea ni arranca, el monitor da
 *   la corrida por perdida a los 60 minutos; si se corta a medias, por colgada a los 240 del
 *   primer aviso: la corrida más larga, con cuatro copias por subir y R2 muy lento, ronda los
 *   150. Sentry avisa en los dos casos. El aviso final no lleva `check_in_id`: sin él, Sentry
 *   cierra el último `in_progress` del monitor. La primera llamada crea el monitor con esta
 *   configuración.
 */
export const DB_BACKUP_SCRIPT = [
  'set -eu',
  'f=/backups/ta-web-$(date -u +%Y%m%dT%H%MZ).dump',
  // Sentry recibe los check-ins de crons en su endpoint de ingesta, con la clave pública del
  // DSN (https://<clave>@<host>/<proyecto>).
  'checkin() { [ -n "${SENTRY_DSN:-}" ] || return 0; k=${SENTRY_DSN#*://}; k=${k%%@*}; h=${SENTRY_DSN#*@}; ' +
    'curl -fsS -m 30 --retry 3 -o /dev/null -X POST -H "Content-Type: application/json" ' +
    `--data "{\\"status\\":\\"$1\\",\\"environment\\":\\"production\\",\\"monitor_config\\":{\\"schedule\\":{\\"type\\":\\"crontab\\",\\"value\\":\\"${DB_BACKUP_CRON}\\"},\\"checkin_margin\\":60,\\"max_runtime\\":240,\\"timezone\\":\\"UTC\\",\\"failure_issue_threshold\\":1,\\"recovery_threshold\\":1}}" ` +
    '"https://${h%%/*}/api/${h##*/}/cron/db-backup/$k/" || echo "No se pudo avisar a Sentry" >&2; }',
  'finish() { rc=$?; rm -f "$f.part"; if [ "$rc" -eq 0 ]; then checkin ok; else checkin error; fi; exit "$rc"; }',
  'trap finish EXIT',
  'rm -f /backups/ta-web-*.dump.part',
  'ls -1t /backups/ta-web-*.dump 2>/dev/null | tail -n +14 | xargs -r rm -f',
  // Si pg_dump falla, la corrida sigue para subir las copias pendientes y acaba en error.
  'bad=0; today=',
  'if pg_dump "$DATABASE_URL" -Fc --no-owner --no-privileges -f "$f.part"; then mv "$f.part" "$f"; today=$f; else echo "No se pudo volcar la base" >&2; bad=1; fi',
  'ls -lh /backups',
  'checkin in_progress',
  '[ -n "${BACKUP_S3_ENDPOINT:-}" ] && [ -n "${BACKUP_S3_BUCKET:-}" ] && [ -n "${BACKUP_S3_ACCESS_KEY_ID:-}" ] && [ -n "${BACKUP_S3_SECRET_ACCESS_KEY:-}" ] || { echo "Faltan las variables BACKUP_S3_* del bucket de R2" >&2; exit 1; }',
  'r2() { curl -sS --connect-timeout 30 --aws-sigv4 aws:amz:auto:s3 --user "$BACKUP_S3_ACCESS_KEY_ID:$BACKUP_S3_SECRET_ACCESS_KEY" "$@"; }',
  // Si no se sabe si una copia está en R2, se sube: el candado del bucket no deja pisarla. Por
  // eso, tras una subida fallida se vuelve a preguntar: puede que ya estuviera.
  'stored() { [ "$(r2 -I -m 60 --retry 3 -o /dev/null -w "%{http_code}" "$1")" = 200 ]; }',
  // Un rechazo de R2 (3xx o 4xx: sin permiso, o el candado de una copia que ya estaba) no se
  // repite, porque cada intento sube la copia entera. Lo pasajero (sin respuesta, 408, 429 o
  // 5xx), hasta seis veces y media hora en total: por eso no vale el --retry de curl, que con
  // --retry-all-errors no distingue uno de otro.
  'send() { n=0; w=1; end=$(($(date +%s) + 1800)); while :; do ' +
    'if c=$(r2 -m "$((end - $(date +%s)))" --speed-limit 1000 --speed-time 60 -o /dev/null -w "%{http_code}" -T "$1" "$2"); then ' +
    'case "$c" in 2??) echo "En R2: ${1##*/}"; return 0;; esac; fi; ' +
    'echo "R2 respondió ${c:-000} a ${1##*/}" >&2; ' +
    'case "$c" in 408|429) ;; [34]??) return 1;; esac; ' +
    'n=$((n + 1)); [ "$n" -lt 6 ] && [ "$(($(date +%s) + w + 60))" -lt "$end" ] || return 1; ' +
    'sleep "$w"; w=$((w * 2)); done; }',
  // La de hoy primero, y por su nombre: sube aunque no se puedan listar las anteriores. La
  // primera que falla corta la corrida: si R2 no responde, las demás tampoco subirían.
  'for d in $today $(find /backups -name "ta-web-*.dump" ! -name "${f##*/}" -mtime -3 | sort -r); do u=$BACKUP_S3_ENDPOINT/$BACKUP_S3_BUCKET/${d##*/}; stored "$u" || send "$d" "$u" || stored "$u"; done',
  'exit "$bad"',
].join('; ')
