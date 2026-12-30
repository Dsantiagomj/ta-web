import { describe, expect, it } from 'vitest'

import {
  PAST_DUE_GRACE_MS,
  isPremium,
  premiumEndedAt,
  premiumEndsAt,
  type Entitlement,
} from '../../src/lib/members/entitlements'

// ENT-1: Premium es una fila activa, una cancelada que aún está dentro del periodo pagado,
// o una con el cobro fallido dentro de los 3 días de gracia tras el fin del periodo.
const NOW = new Date('2026-12-10T12:00:00.000Z')
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs)
const DAY = 24 * 60 * 60 * 1000

function row(status: Entitlement['status'], currentPeriodEnd: Date | null): Entitlement {
  return { status, currentPeriodEnd }
}

describe('isPremium', () => {
  it('sin filas no es Premium', () => {
    expect(isPremium([], NOW)).toBe(false)
  })

  describe('active', () => {
    it('sin fecha de fin es Premium (una concesión manual sin caducidad)', () => {
      expect(isPremium([row('active', null)], NOW)).toBe(true)
    })

    it('con el fin en el futuro es Premium', () => {
      expect(isPremium([row('active', at(1))], NOW)).toBe(true)
    })

    it('justo en el instante del fin ya no lo es', () => {
      expect(isPremium([row('active', at(0))], NOW)).toBe(false)
    })

    it('con el fin pasado no lo es, ni un milisegundo después', () => {
      expect(isPremium([row('active', at(-1))], NOW)).toBe(false)
      expect(isPremium([row('active', at(-30 * DAY))], NOW)).toBe(false)
    })
  })

  describe('canceled', () => {
    it('dentro del periodo pagado sigue siendo Premium', () => {
      expect(isPremium([row('canceled', at(1))], NOW)).toBe(true)
      expect(isPremium([row('canceled', at(20 * DAY))], NOW)).toBe(true)
    })

    it('justo en el instante del fin deja de serlo, y sin gracia', () => {
      expect(isPremium([row('canceled', at(0))], NOW)).toBe(false)
      expect(isPremium([row('canceled', at(-1))], NOW)).toBe(false)
      expect(isPremium([row('canceled', at(-DAY))], NOW)).toBe(false)
    })

    it('sin fecha de fin no hay periodo pagado que respetar', () => {
      expect(isPremium([row('canceled', null)], NOW)).toBe(false)
    })
  })

  describe('past_due', () => {
    it('la gracia son 3 días', () => {
      expect(PAST_DUE_GRACE_MS).toBe(3 * DAY)
    })

    it('dentro de los 3 días de gracia tras el fin sigue siendo Premium', () => {
      expect(isPremium([row('past_due', at(-1))], NOW)).toBe(true)
      expect(isPremium([row('past_due', at(-3 * DAY + 1))], NOW)).toBe(true)
    })

    it('antes del fin (renovación fallida adelantada) también', () => {
      expect(isPremium([row('past_due', at(DAY))], NOW)).toBe(true)
    })

    it('justo a los 3 días del fin deja de serlo', () => {
      expect(isPremium([row('past_due', at(-3 * DAY))], NOW)).toBe(false)
      expect(isPremium([row('past_due', at(-3 * DAY - 1))], NOW)).toBe(false)
      expect(isPremium([row('past_due', at(-10 * DAY))], NOW)).toBe(false)
    })

    it('sin fecha de fin no se puede medir la gracia', () => {
      expect(isPremium([row('past_due', null)], NOW)).toBe(false)
    })
  })

  describe('revoked', () => {
    it('nunca es Premium, tenga el periodo que tenga', () => {
      expect(isPremium([row('revoked', null)], NOW)).toBe(false)
      expect(isPremium([row('revoked', at(30 * DAY))], NOW)).toBe(false)
    })
  })

  it('basta una fila que cuente: las demás no la anulan', () => {
    const rows = [row('revoked', null), row('canceled', at(-DAY)), row('active', at(DAY))]
    expect(isPremium(rows, NOW)).toBe(true)
    expect(isPremium([...rows].reverse(), NOW)).toBe(true)
    expect(isPremium(rows.slice(0, 2), NOW)).toBe(false)
  })

  it('acepta el fin como texto ISO (de JSON o SQL crudo) y uno ilegible no da acceso', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    expect(isPremium([{ status: 'active', currentPeriodEnd: '2026-12-11T00:00:00Z' }], now)).toBe(
      true,
    )
    expect(isPremium([{ status: 'canceled', currentPeriodEnd: '2026-12-09T00:00:00Z' }], now)).toBe(
      false,
    )
    expect(isPremium([{ status: 'active', currentPeriodEnd: 'no es una fecha' }], now)).toBe(false)
  })

  it('no toca las filas que recibe', () => {
    const rows = [row('active', at(DAY))]
    const copy = structuredClone(rows)
    isPremium(rows, NOW)
    expect(rows).toEqual(copy)
  })
})

describe('premiumEndsAt', () => {
  it('es el fin más tardío de lo que sigue dando Premium', () => {
    const rows = [row('active', at(DAY)), row('canceled', at(3 * DAY)), row('revoked', at(9 * DAY))]
    expect(premiumEndsAt(rows, NOW)).toEqual(at(3 * DAY))
  })

  it('no hay fecha si no es Premium o si no tiene fin', () => {
    expect(premiumEndsAt([], NOW)).toBeNull()
    expect(premiumEndsAt([row('active', at(-1))], NOW)).toBeNull()
    expect(premiumEndsAt([row('active', at(DAY)), row('active', null)], NOW)).toBeNull()
  })
})

describe('premiumEndedAt', () => {
  const ended = (status: Entitlement['status'], end: Date | null, updatedAt = at(-20 * DAY)) => ({
    status,
    currentPeriodEnd: end,
    updatedAt,
  })

  it('es el fin más tardío, con la gracia del cobro fallido', () => {
    expect(premiumEndedAt([ended('active', at(-5 * DAY)), ended('canceled', at(-9 * DAY))])).toBe(
      at(-5 * DAY).getTime(),
    )
    expect(premiumEndedAt([ended('past_due', at(-5 * DAY))])).toBe(at(-2 * DAY).getTime())
  })

  it('una revocada se acabó al revocarla, no en su fin', () => {
    expect(premiumEndedAt([ended('revoked', at(9 * DAY), at(-DAY))])).toBe(at(-DAY).getTime())
    expect(premiumEndedAt([ended('revoked', null, at(-DAY))])).toBe(at(-DAY).getTime())
    expect(premiumEndedAt([ended('revoked', at(-3 * DAY), at(-DAY))])).toBe(at(-3 * DAY).getTime())
  })

  it('sin filas o con una fecha ilegible, 0', () => {
    expect(premiumEndedAt([])).toBe(0)
    expect(premiumEndedAt([{ ...ended('active', null), currentPeriodEnd: 'nada' }])).toBe(0)
  })
})
