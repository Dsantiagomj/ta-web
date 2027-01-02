import { DB_BACKUP_CRON, DB_BACKUP_IMAGE } from './railway'

/**
 * La copia diaria de la base de Umami. Umami vive en su propio proyecto de Railway, que
 * `.railway/railway.ts` no declara: el servicio `umami-backup` se crea y se cambia a mano con
 * estos valores. Cómo: docs/legacy/infra.md («Umami backups»).
 */

/**
 * La misma hora que `db-backup`, porque comparten el monitor de crons de Sentry: el plan
 * gratuito trae uno solo, y su agenda vale para todos sus entornos. Umami avisa en el entorno
 * `umami`. Si se mueve una, se mueve la otra, o Sentry da esta por perdida cada día.
 */
export const UMAMI_BACKUP_CRON = DB_BACKUP_CRON

/** La imagen ya revisada de `db-backup`. Su pg_dump 17 vuelca el Postgres 16 de Umami. */
export const UMAMI_BACKUP_IMAGE = DB_BACKUP_IMAGE

/** Referencias de Railway. `SENTRY_DSN` se pone aparte: es de otro proyecto. */
export const UMAMI_BACKUP_VARIABLES = {
  DATABASE_URL: '${{Postgres.DATABASE_URL}}',
  S3_ENDPOINT: '${{umami-backups.ENDPOINT}}',
  S3_BUCKET: '${{umami-backups.BUCKET}}',
  S3_REGION: '${{umami-backups.REGION}}',
  S3_ACCESS_KEY_ID: '${{umami-backups.ACCESS_KEY_ID}}',
  S3_SECRET_ACCESS_KEY: '${{umami-backups.SECRET_ACCESS_KEY}}',
}

/**
 * El script de la copia. Va dentro de `sh -c '...'`, así que no puede llevar comillas simples.
 *
 * - Lee la copia entera (`pg_restore` a /dev/null) antes de subirla: una copia rota no pisa a
 *   otra buena.
 * - Catorce nombres que se turnan, uno por día: se guardan catorce días sin borrar nada.
 * - Tras subir, compara el tamaño que tiene en el bucket con el del archivo.
 * - Avisa a Sentry al empezar y al acabar (`ok` o `error`). Va por el monitor de crons y no
 *   como un error normal: la cuota de errores se agota y Sentry los descarta. No manda la
 *   configuración del monitor, que es la de `db-backup`.
 */
export const UMAMI_BACKUP_SCRIPT = [
  'set -eu',
  'f=/tmp/umami.dump',
  // El endpoint de check-ins sale del DSN (https://<clave>@<host>/<proyecto>).
  'checkin() { [ -n "${SENTRY_DSN:-}" ] || return 0; k=${SENTRY_DSN#*://}; k=${k%%@*}; h=${SENTRY_DSN#*@}; ' +
    'curl -fsS -m 30 --retry 3 -o /dev/null -X POST -H "Content-Type: application/json" ' +
    '--data "{\\"status\\":\\"$1\\",\\"environment\\":\\"umami\\"}" ' +
    '"https://${h%%/*}/api/${h##*/}/cron/db-backup/$k/" || echo "No se pudo avisar a Sentry" >&2; }',
  'finish() { rc=$?; if [ "$rc" -eq 0 ]; then checkin ok; else checkin error; fi; exit "$rc"; }',
  'trap finish EXIT',
  'checkin in_progress',
  'pg_dump "$DATABASE_URL" -Fc --no-owner --no-privileges -f "$f"',
  'pg_restore -f /dev/null "$f"',
  'size=$(($(wc -c < "$f")))',
  'name=umami-dia-$(($(date +%s) / 86400 % 14)).dump',
  'url="${S3_ENDPOINT%%://*}://$S3_BUCKET.${S3_ENDPOINT#*://}/$name"',
  's3() { curl -fsS --connect-timeout 30 --retry 5 --retry-all-errors --aws-sigv4 "aws:amz:$S3_REGION:s3" --user "$S3_ACCESS_KEY_ID:$S3_SECRET_ACCESS_KEY" "$@"; }',
  's3 -m 900 -o /dev/null -T "$f" "$url"',
  'stored=$(s3 -m 60 -I "$url" | tr -d "\\r" | sed -n "s/^[Cc]ontent-[Ll]ength: //p")',
  '[ "$stored" = "$size" ] || { echo "$name pesa $size bytes y en el bucket ${stored:-nada}" >&2; exit 1; }',
  'echo "Copia guardada: $name, $size bytes"',
].join('; ')

export const UMAMI_BACKUP_START = `sh -c '${UMAMI_BACKUP_SCRIPT}'`
