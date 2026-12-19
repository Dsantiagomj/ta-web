import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

// Producción aplica migraciones, no el push: sin las de los grupos, /api/grupos y /grupo/<código>
// fallarían. Las dos tablas llegan con las suyas, en el índice que aplica `pnpm migrate`.
const dir = join(process.cwd(), 'src/migrations')
const up = (file: string) =>
  readFileSync(join(dir, file), 'utf8').split('export async function down')[0]!

describe('la migración de los grupos de checklist', () => {
  it('crea las dos tablas y está en el índice que aplica pnpm migrate', () => {
    const files = readdirSync(dir).filter((file) => /^\d{8}_\d{6}_.+\.ts$/.test(file))
    const creates = files.filter((file) => /CREATE TABLE "member_group"/.test(up(file)))
    expect(creates).toHaveLength(1)
    expect(up(creates[0]!)).toMatch(/CREATE TABLE "member_group_member" \(/)
    expect(readFileSync(join(dir, 'index.ts'), 'utf8')).toContain(creates[0]!.replace(/\.ts$/, ''))
  })

  it('las claves ajenas borran en cascada y el código de invitación es único', () => {
    const file = readdirSync(dir).find((f) => /CREATE TABLE "member_group"/.test(up(f)))!
    const sql = up(file)
    expect(sql.match(/ON DELETE cascade/g)?.length).toBeGreaterThanOrEqual(5)
    expect(sql).toMatch(/member_group_invite_code_unique/)
    expect(sql).toMatch(/member_group_member_profile_checklist_idx/)
  })
})
