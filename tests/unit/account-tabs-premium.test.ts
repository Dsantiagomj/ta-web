import { describe, expect, it } from 'vitest'

import { activeTab } from '@/components/members/AccountTabs'
import { membersStrings } from '@/components/members/members-strings'

// Las cinco pestañas de /cuenta: Resumen, Perfil, Personajes, Suscripción y Privacidad.
describe('pestañas de /cuenta', () => {
  it('son cinco, en este orden y con estas rutas', () => {
    expect(membersStrings.tabs.map((t) => [t.href, t.label])).toEqual([
      ['/cuenta', 'Resumen'],
      ['/cuenta/perfil', 'Perfil'],
      ['/cuenta/personaje', 'Personajes'],
      ['/cuenta/suscripcion', 'Suscripción'],
      ['/cuenta/privacidad', 'Privacidad'],
    ])
  })

  it('marca activa /cuenta/suscripcion y no confunde las demás', () => {
    expect(activeTab('/cuenta/suscripcion')).toBe('/cuenta/suscripcion')
    expect(activeTab('/cuenta/personaje')).toBe('/cuenta/personaje')
    expect(activeTab('/cuenta/perfil')).toBe('/cuenta/perfil')
    expect(activeTab('/cuenta')).toBe('/cuenta')
  })
})
