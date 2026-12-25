import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  MIGRATIONS_DIR,
  migrationSnapshots,
  pruneMigrationSnapshots,
} from '../../scripts/migration-snapshots'

const dirs: string[] = []

function dirWith(...files: string[]): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'migraciones-'))
  dirs.push(dir)
  for (const file of files) writeFileSync(path.join(dir, file), '{}')
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('fotos del esquema de las migraciones', () => {
  // Si falla después de unir otra rama con migraciones: borra tu migración, rebasa y vuelve
  // a crearla con `pnpm migrate:create`, para que parta de la foto que ya está en main.
  it('el repositorio guarda solo la más nueva, junto a su migración', () => {
    const snapshots = migrationSnapshots()

    expect(snapshots).toHaveLength(1)
    const migration = path.join(MIGRATIONS_DIR, snapshots[0]!.replace(/\.json$/, '.ts'))
    expect(existsSync(migration)).toBe(true)
  })

  it('borra las anteriores y no toca las migraciones', () => {
    const dir = dirWith(
      '20260102_000000_b.json',
      '20260102_000000_b.ts',
      '20260101_000000_a.json',
      '20260101_000000_a.ts',
      '20260103_000000_solo_datos.ts',
    )

    expect(pruneMigrationSnapshots(dir)).toEqual(['20260101_000000_a.json'])
    expect(readdirSync(dir).sort()).toEqual([
      '20260101_000000_a.ts',
      '20260102_000000_b.json',
      '20260102_000000_b.ts',
      '20260103_000000_solo_datos.ts',
    ])
  })

  it('con una sola foto, o ninguna, no borra nada', () => {
    expect(pruneMigrationSnapshots(dirWith('20260101_000000_a.json'))).toEqual([])
    expect(pruneMigrationSnapshots(dirWith())).toEqual([])
  })
})
