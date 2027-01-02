import { DB_BACKUP_IMAGE } from './railway'

/**
 * La copia semanal de la base de Umami. Umami vive en su propio proyecto de Railway, que
 * `.railway/railway.ts` no declara: el servicio `umami-backup` se crea y se cambia a mano con
 * estos valores. Cómo: docs/legacy/infra.md («Umami backups»).
 */

/**
 * Los viernes a las 06:00 UTC, un día antes de la auditoría semanal, que mira si llegó. Si la
 * tarea ni arranca no hay otro aviso: el plan de Sentry trae un solo monitor de crons y lo usa
 * `db-backup`.
 */
export const UMAMI_BACKUP_CRON = '0 6 * * 5'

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
 * - Ocho nombres que se turnan, uno por semana: se guardan ocho semanas sin borrar nada.
 * - Tras subir, compara el tamaño que tiene en el bucket con el del archivo.
 * - Si algo falla, manda un error a Sentry y acaba en error.
 */
export const UMAMI_BACKUP_SCRIPT = [
  'set -eu',
  'f=/tmp/umami.dump',
  // Un evento en el endpoint de ingesta del DSN (https://<clave>@<host>/<proyecto>). La huella
  // lleva el día: si no, el fallo de otra semana caería en un aviso ya abierto, sin correo.
  'notify() { [ -n "${SENTRY_DSN:-}" ] || return 0; k=${SENTRY_DSN#*://}; k=${k%%@*}; h=${SENTRY_DSN#*@}; ' +
    'id=$(od -An -N16 -tx1 /dev/urandom | tr -d " \\n"); ' +
    'printf "%s\\n" "{\\"event_id\\":\\"$id\\"}" "{\\"type\\":\\"event\\"}" ' +
    '"{\\"event_id\\":\\"$id\\",\\"message\\":\\"La copia semanal de Umami ha fallado\\",\\"level\\":\\"fatal\\",\\"platform\\":\\"other\\",\\"environment\\":\\"production\\",\\"fingerprint\\":[\\"umami-backup\\",\\"$(date -u +%Y%m%d)\\"]}" > "$f.event"; ' +
    'curl -fsS -m 30 --retry 3 -o /dev/null -X POST -H "Content-Type: application/x-sentry-envelope" --data-binary "@$f.event" ' +
    '"https://${h%%/*}/api/${h##*/}/envelope/?sentry_key=$k&sentry_version=7" || echo "No se pudo avisar a Sentry" >&2; }',
  'finish() { rc=$?; [ "$rc" -eq 0 ] || notify; exit "$rc"; }',
  'trap finish EXIT',
  'pg_dump "$DATABASE_URL" -Fc --no-owner --no-privileges -f "$f"',
  'pg_restore -f /dev/null "$f"',
  'size=$(($(wc -c < "$f")))',
  'name=umami-semana-$(($(date +%s) / 604800 % 8)).dump',
  'url="${S3_ENDPOINT%%://*}://$S3_BUCKET.${S3_ENDPOINT#*://}/$name"',
  's3() { curl -fsS --connect-timeout 30 --retry 5 --retry-all-errors --aws-sigv4 "aws:amz:$S3_REGION:s3" --user "$S3_ACCESS_KEY_ID:$S3_SECRET_ACCESS_KEY" "$@"; }',
  's3 -m 900 -o /dev/null -T "$f" "$url"',
  'stored=$(s3 -m 60 -I "$url" | tr -d "\\r" | sed -n "s/^[Cc]ontent-[Ll]ength: //p")',
  '[ "$stored" = "$size" ] || { echo "$name pesa $size bytes y en el bucket ${stored:-nada}" >&2; exit 1; }',
  'echo "Copia guardada: $name, $size bytes"',
].join('; ')

export const UMAMI_BACKUP_START = `sh -c '${UMAMI_BACKUP_SCRIPT}'`
