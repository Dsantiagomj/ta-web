import { describe, expect, it } from 'vitest'

import { betaAllows, betaEmails, membersEnabled, membersMode } from '@/lib/members/flags'

// OPS-3. Los tres modos de las cuentas: apagadas, beta (con lista) y encendidas para todos.
describe('membersMode', () => {
  it('sin MEMBERS_ENABLED=1 está apagado, con o sin lista', () => {
    expect(membersMode({})).toBe('off')
    expect(membersMode({ MEMBERS_ENABLED: '' })).toBe('off')
    expect(membersMode({ MEMBERS_ENABLED: 'true' })).toBe('off')
    expect(membersMode({ MEMBERS_ENABLED: '0', MEMBERS_BETA_EMAILS: 'a@b.test' })).toBe('off')
    expect(membersMode({ MEMBERS_BETA_EMAILS: 'a@b.test' })).toBe('off')
  })

  it('con MEMBERS_ENABLED=1 y sin lista está encendido para todos', () => {
    expect(membersMode({ MEMBERS_ENABLED: '1' })).toBe('on')
    expect(membersMode({ MEMBERS_ENABLED: ' 1 ', MEMBERS_BETA_EMAILS: '' })).toBe('on')
    expect(membersMode({ MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: '   ' })).toBe('on')
  })

  it('con MEMBERS_ENABLED=1 y una lista es beta', () => {
    expect(membersMode({ MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: 'a@b.test' })).toBe('beta')
  })

  it('una lista que solo trae comas sigue siendo beta: nunca abre la puerta a todos', () => {
    const env = { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: ' , ,' }
    expect(membersMode(env)).toBe('beta')
    expect(betaAllows(env, 'a@b.test')).toBe(false)
  })

  it('membersEnabled sigue valiendo: solo el modo apagado es falso', () => {
    expect(membersEnabled({})).toBe(false)
    expect(membersEnabled({ MEMBERS_ENABLED: '1' })).toBe(true)
    expect(membersEnabled({ MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: 'a@b.test' })).toBe(true)
    expect(membersEnabled({ MEMBERS_ENABLED: '0' })).toBe(false)
  })
})

describe('la lista de la beta', () => {
  it('son correos separados por comas, sin espacios ni mayúsculas, sin repetidos', () => {
    expect(
      betaEmails({
        MEMBERS_BETA_EMAILS: ' Ana@Ejemplo.test ,luis@ejemplo.test,,ANA@ejemplo.test ',
      }),
    ).toEqual(['ana@ejemplo.test', 'luis@ejemplo.test'])
    expect(betaEmails({})).toEqual([])
  })

  it('en beta solo pasa quien está en la lista, sin importar mayúsculas ni espacios', () => {
    const env = { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: 'ana@ejemplo.test, Luis@Ejemplo.test' }
    expect(betaAllows(env, 'ana@ejemplo.test')).toBe(true)
    expect(betaAllows(env, ' LUIS@ejemplo.TEST ')).toBe(true)
    expect(betaAllows(env, 'otra@ejemplo.test')).toBe(false)
    expect(betaAllows(env, '')).toBe(false)
  })

  it('encendido para todos o apagado, la lista no filtra a nadie', () => {
    expect(betaAllows({ MEMBERS_ENABLED: '1' }, 'cualquiera@ejemplo.test')).toBe(true)
    expect(betaAllows({}, 'cualquiera@ejemplo.test')).toBe(true)
  })
})
