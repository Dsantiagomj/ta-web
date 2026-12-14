import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

// Producción aplica migraciones, no el push: sin ellas, el layout (que lee «Publicidad» con
// ADS_ENABLED=1) y /ads.txt fallarían. El global «ads» llega con las suyas, en el índice.
const dir = join(process.cwd(), 'src/migrations')
const up = (file: string) =>
  readFileSync(join(dir, file), 'utf8').split('export async function down')[0]!

describe('la migración del global «Publicidad»', () => {
  it('crea sus dos tablas y está en el índice que aplica pnpm migrate', () => {
    const files = readdirSync(dir).filter((file) => /^\d{8}_\d{6}_.+\.ts$/.test(file))
    const creates = files.filter((file) => /CREATE TABLE "ads_networks"/.test(up(file)))
    expect(creates).toHaveLength(1)
    expect(up(creates[0]!)).toMatch(/CREATE TABLE "ads" \(/)
    expect(readFileSync(join(dir, 'index.ts'), 'utf8')).toContain(creates[0]!.replace(/\.ts$/, ''))
  })
})
