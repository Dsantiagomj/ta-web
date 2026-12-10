import config from '@payload-config'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// ENT-2: la vista de Premium manual está registrada en el panel y los miembros siguen sin
// existir para la API REST de Payload.

describe('Premium manual en el panel', () => {
  it('la vista «Premium de la beta» cuelga de /admin/miembros', async () => {
    const sanitized = await config
    const views = sanitized.admin.components?.views as Record<string, { path?: string }>
    expect(views.members?.path).toBe('/miembros')
    expect(JSON.stringify(views.members)).toContain('/components/admin/members/MembersView')
  })

  it('ninguna colección ni global de Payload expone miembros', async () => {
    const sanitized = await config
    const slugs = [
      ...sanitized.collections.map((c) => c.slug),
      ...sanitized.globals.map((g) => g.slug),
    ]
    expect(slugs.filter((slug) => /member|premium|entitlement/i.test(slug))).toEqual([])
    const endpoints = (sanitized.endpoints ?? []).map((endpoint) => endpoint.path)
    expect(endpoints.filter((path) => /member|premium|entitlement/i.test(path))).toEqual([])
  })

  it('el mapa de importaciones del panel trae la vista', () => {
    const map = readFileSync('src/app/(payload)/admin/importMap.js', 'utf8')
    expect(map).toContain('components/admin/members/MembersView')
  })
})
