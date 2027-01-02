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

import {
  UMAMI_BACKUP_CRON,
  UMAMI_BACKUP_IMAGE,
  UMAMI_BACKUP_SCRIPT,
  UMAMI_BACKUP_START,
  UMAMI_BACKUP_VARIABLES,
} from '../../.railway/umami-backup'

const WEEK = 7 * 24 * 60 * 60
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
  stub('date', [`case "$*" in *%s*) echo ${now};; *) echo 20270101;; esac`])
  stub('pg_dump', [
    note('pg_dump'),
    'while [ "$#" -gt 0 ]; do [ "$1" = "-f" ] && out="$2"; shift; done',
    'printf 12345 > "$out"',
    exit('dump'),
  ])
  stub('pg_restore', [note('pg_restore'), exit('corrupt')])
  stub('curl', [
    note('curl'),
    // El evento va en un archivo (`--data-binary @…`): se anota lo que lleva.
    `for a in "$@"; do case "$a" in @*) cat "\${a#@}" >> "${log}";; esac; done`,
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
        ? 'aviso'
        : call.includes('[-T]')
          ? 'subida'
          : call.includes('[-I]')
            ? 'comprobación'
            : call.split(' ')[0],
    ),
    raw,
  }
}

const slot = (raw: string) => /umami-semana-(\d+)\.dump/.exec(raw)?.[1]

describe('la copia semanal de Umami', () => {
  it('corre los viernes, en una imagen fija con pg_dump y curl', () => {
    expect(UMAMI_BACKUP_CRON).toBe('0 6 * * 5')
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
    expect(steps).toEqual(['pg_dump', 'pg_restore', 'subida', 'comprobación'])
    expect(raw).toContain('[aws:amz:auto:s3]')
    expect(raw).toContain('[key-id:key-secret]')
    expect(raw).toContain('[https://umami-backups-abc.t3.storageapi.dev/umami-semana-0.dump]')
  })

  it('guarda ocho semanas y luego pisa la más vieja: no hay nada que borrar', () => {
    const slots = [0, 1, 7, 8].map((week) => slot(run({ now: week * WEEK }).raw))

    expect(slots).toEqual(['0', '1', '7', '0'])
  })

  // Nada que no esté bien puede pisar la copia de hace ocho semanas.
  it.each<[string, Failure, string[]]>([
    ['el volcado', 'dump', ['pg_dump', 'aviso']],
    ['la lectura de la copia', 'corrupt', ['pg_dump', 'pg_restore', 'aviso']],
    ['la subida', 'upload', ['pg_dump', 'pg_restore', 'subida', 'aviso']],
    ['la comprobación', 'short', ['pg_dump', 'pg_restore', 'subida', 'comprobación', 'aviso']],
  ])('si falla %s, acaba en error y avisa a Sentry', (_, failure, expected) => {
    const { status, steps, raw } = run({ fail: [failure] })

    expect(status).not.toBe(0)
    expect(steps).toEqual(expected)
    expect(raw).toContain('[https://o42.ingest.us.sentry.io/api/4567/envelope/?sentry_key=abc123')
    const event = JSON.parse(raw.split('\n').find((line) => line.includes('"message"')) ?? 'null')
    // La huella lleva el día: cada semana que falle abre su propio aviso.
    expect(event).toMatchObject({
      level: 'fatal',
      environment: 'production',
      fingerprint: ['umami-backup', '20270101'],
    })
    expect(event.event_id).toMatch(/^[0-9a-f]{32}$/)
    expect(raw.slice(raw.indexOf('envelope'))).not.toContain('key-secret')
  })

  it('sin DSN o con Sentry caído, el fallo sigue siendo un fallo', () => {
    const { SENTRY_DSN: _, ...withoutDsn } = ENV

    expect(run({ env: withoutDsn, fail: ['dump'] })).toMatchObject({ steps: ['pg_dump'] })
    expect(run({ env: withoutDsn, fail: ['dump'] }).status).not.toBe(0)
    expect(run({ fail: ['dump', 'sentry'] }).status).not.toBe(0)
  })
})
