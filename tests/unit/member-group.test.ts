import { describe, expect, it } from 'vitest'

import { ENTRAR, withNext } from '@/components/members/entrar/links'
import { entrarHref, safeNextPath } from '@/lib/members/client/next-path'
import { INVITE_TTL_MS, MAX_GROUP_MEMBERS, isInviteCode, newInviteCode } from '@/lib/members/groups'

// PREM-7. Las reglas puras de los grupos: el código de invitación y que /grupo/<código> sobrevive
// al `?next=` de /entrar.
describe('el código de invitación', () => {
  it('son 16 caracteres seguros para una URL', () => {
    for (let i = 0; i < 200; i++) expect(newInviteCode()).toMatch(/^[A-Za-z0-9_-]{16}$/)
  })

  it('no se repite', () => {
    expect(new Set(Array.from({ length: 1000 }, newInviteCode)).size).toBe(1000)
  })

  it('isInviteCode solo da por bueno uno con esa forma', () => {
    expect(isInviteCode(newInviteCode())).toBe(true)
    for (const bad of [
      '',
      'corto',
      'a'.repeat(17),
      'a'.repeat(15) + '/',
      'a'.repeat(15) + '+',
      null,
      7,
    ]) {
      expect(isInviteCode(bad)).toBe(false)
    }
  })
})

describe('los límites del grupo', () => {
  it('caben 8 y el enlace dura 7 días', () => {
    expect(MAX_GROUP_MEMBERS).toBe(8)
    expect(INVITE_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000)
  })
})

describe('volver a /grupo/<código> después de entrar', () => {
  it('safeNextPath deja pasar la ruta de la invitación con cualquier código que genera el servidor', () => {
    for (let i = 0; i < 200; i++) {
      const path = `/grupo/${newInviteCode()}`
      expect(safeNextPath(path)).toBe(path)
    }
  })

  it('entrarHref y withNext la llevan en ?next=', () => {
    const path = '/grupo/AbCdEfGhIjKlMnOp'
    expect(entrarHref(path)).toBe(`/entrar?next=${encodeURIComponent(path)}`)
    expect(withNext(ENTRAR.signUp, path)).toBe(`/entrar/registro?next=${encodeURIComponent(path)}`)
    expect(withNext(ENTRAR.signIn, path)).toBe(`/entrar?next=${encodeURIComponent(path)}`)
  })
})
