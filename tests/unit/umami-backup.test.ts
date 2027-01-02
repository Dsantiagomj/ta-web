import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { DB_BACKUP_CRON, DB_BACKUP_SCRIPT } from '../../.railway/railway'
import {
  UMAMI_BACKUP_CRON,
  UMAMI_BACKUP_IMAGE,
  UMAMI_BACKUP_SCRIPT,
  UMAMI_BACKUP_START,
  UMAMI_BACKUP_VARIABLES,
} from '../../.railway/umami-backup'

const DAY = 24 * 60 * 60
const ENV = {
  DATABASE_URL: 'postgres://u:p@db:5432/railway',
  S3_ENDPOINT: 'https://t3.storageapi.dev',
  S3_BUCKET: 'umami-backups-abc',
  S3_REGION: 'auto',
  S3_ACCESS_KEY_ID: 'key-id',
  S3_SECRET_ACCESS_KEY: 'key-secret',
  SENTRY_DSN: 'https://abc123@o42.ingest.us.sentry.io/4567',
}

type Failure = 'dump' | 'corrupt' | 'upload' | 'short' | 'sentry'

// Corre el script con pg_dump, pg_restore, curl y date falsos, que anotan sus argumentos.
function run({
  env = ENV,
  fail = [],
  now = 0,
}: { env?: Record<string, string>; fail?: Failure[]; now?: number } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'umami-backup-'))
  const bin = path.join(root, 'bin')
  const log = path.join(root, 'calls.log')
  mkdirSync(bin)
  const stub = (name: string, lines: string[]) => {
    writeFileSync(path.join(bin, name), ['#!/bin/sh', ...lines, ''].join('\n'))
    chmodSync(path.join(bin, name), 0o755)
  }
  const note = (name: string) =>
    `printf "${name}" >> "${log}"; for a in "$@"; do printf " [%s]" "$a" >> "${log}"; done; echo >> "${log}"`
  const exit = (failure: Failure) => `exit ${fail.includes(failure) ? 1 : 0}`
  stub('date', [`echo ${now}`])
  stub('pg_dump', [
    note('pg_dump'),
    'while [ "$#" -gt 0 ]; do [ "$1" = "-f" ] && out="$2"; shift; done',
    'printf 12345 > "$out"',
    exit('dump'),
  ])
  stub('pg_restore', [note('pg_restore'), exit('corrupt')])
  stub('curl', [
    note('curl'),
    `case "$*" in *sentry*) ${exit('sentry')};; esac`,
    // HEAD: lo que el bucket dice que pesa la copia.
    `case "$*" in *" -I "*) printf "HTTP/2 200\\r\\ncontent-length: ${fail.includes('short') ? 3 : 5}\\r\\n\\r\\n"; exit 0;; esac`,
    exit('upload'),
  ])
  const result = spawnSync('sh', ['-c', UMAMI_BACKUP_SCRIPT.replaceAll('/tmp/', `${root}/`)], {
    env: { NODE_ENV: 'test', PATH: `${bin}:/usr/bin:/bin`, ...env },
    encoding: 'utf8',
  })
  const raw = existsSync(log) ? readFileSync(log, 'utf8').trim() : ''
  rmSync(root, { recursive: true, force: true })
  return {
    status: result.status,
    stderr: result.stderr,
    steps: [...raw.matchAll(/^(pg_dump|pg_restore|curl) .*$/gm)].map(([call]) =>
      call.includes('sentry')
        ? /"status":"(\w+)"/.exec(call)?.[1]
        : call.includes('[-T]')
          ? 'subida'
          : call.includes('[-I]')
            ? 'comprobación'
            : call.split(' ')[0],
    ),
    raw,
  }
}

const slot = (raw: string) => /umami-dia-(\d+)\.dump/.exec(raw)?.[1]

describe('la copia diaria de Umami', () => {
  // Las dos tareas comparten el monitor de Sentry, que tiene una sola agenda.
  it('corre a la hora de db-backup, en una imagen fija con pg_dump y curl', () => {
    expect(UMAMI_BACKUP_CRON).toBe(DB_BACKUP_CRON)
    expect(UMAMI_BACKUP_IMAGE).toMatch(/^[\w./-]+:[\w.-]+@sha256:[0-9a-f]{64}$/)
    // Va entre comillas simples: dentro no puede haber ninguna.
    expect(UMAMI_BACKUP_SCRIPT).not.toContain("'")
    expect(UMAMI_BACKUP_START).toBe(`sh -c '${UMAMI_BACKUP_SCRIPT}'`)
  })

  it('toma la base y el bucket por referencia: ningún secreto copiado a mano', () => {
    for (const [name, value] of Object.entries(UMAMI_BACKUP_VARIABLES))
      expect(value, name).toMatch(/^\$\{\{[\w-]+\.[A-Z_]+\}\}$/)
    expect(Object.keys(UMAMI_BACKUP_VARIABLES)).toEqual(
      Object.keys(ENV).filter((name) => name !== 'SENTRY_DSN'),
    )
  })

  it('vuelca, lee la copia entera, la sube y comprueba que llegó completa', () => {
    const { status, stderr, steps, raw } = run()

    expect(status, stderr).toBe(0)
    expect(steps).toEqual(['in_progress', 'pg_dump', 'pg_restore', 'subida', 'comprobación', 'ok'])
    expect(raw).toContain('[aws:amz:auto:s3]')
    expect(raw).toContain('[key-id:key-secret]')
    expect(raw).toContain('[https://umami-backups-abc.t3.storageapi.dev/umami-dia-0.dump]')
  })

  // Catorce nombres que se turnan: el día 14 pisa la copia del día 0 y no hay nada que borrar.
  it.each([
    [0, '0'],
    [13, '13'],
    [14, '0'],
  ])('guarda catorce días: el día %i usa el nombre %s', (day, name) => {
    expect(slot(run({ now: day * DAY }).raw)).toBe(name)
  })

  // Nada que no esté bien puede pisar una copia buena.
  it.each<[string, Failure, string[]]>([
    ['el volcado', 'dump', ['pg_dump', 'error']],
    ['la lectura de la copia', 'corrupt', ['pg_dump', 'pg_restore', 'error']],
    ['la subida', 'upload', ['pg_dump', 'pg_restore', 'subida', 'error']],
    ['la comprobación', 'short', ['pg_dump', 'pg_restore', 'subida', 'comprobación', 'error']],
  ])('si falla %s, acaba en error y avisa a Sentry', (_, failure, expected) => {
    const { status, steps, raw } = run({ fail: [failure] })

    expect(status).not.toBe(0)
    expect(steps).toEqual(['in_progress', ...expected])
    // El monitor de db-backup, en su propio entorno y sin tocar la configuración.
    expect(DB_BACKUP_SCRIPT).toContain('/cron/db-backup/')
    expect(raw).toContain(
      '[--data] [{"status":"error","environment":"umami"}] [https://o42.ingest.us.sentry.io/api/4567/cron/db-backup/abc123/]',
    )
  })

  it('sin DSN o con Sentry caído, el fallo sigue siendo un fallo', () => {
    const { SENTRY_DSN: _, ...withoutDsn } = ENV

    expect(run({ env: withoutDsn, fail: ['dump'] })).toMatchObject({ steps: ['pg_dump'] })
    expect(run({ env: withoutDsn, fail: ['dump'] }).status).not.toBe(0)
    expect(run({ fail: ['dump', 'sentry'] }).status).not.toBe(0)
  })
})
