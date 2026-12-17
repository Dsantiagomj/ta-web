import { describe, expect, it } from 'vitest'

import { MAX_TEAM_IDS, parseTeamQuery } from '@/lib/members/team-progress'

// PREM-9. `GET /api/equipo?q=<id>,<id>…`: los ids de misión se validan con la regla de las
// claves de misión del progreso, se deduplican y van de 1 a 200.
describe('parseTeamQuery', () => {
  it('lee los ids separados por comas, en orden', () => {
    expect(parseTeamQuery('12,34,-5')).toEqual(['12', '34', '-5'])
  })

  it('quita los repetidos y conserva el primero', () => {
    expect(parseTeamQuery('7,8,7,8,9')).toEqual(['7', '8', '9'])
  })

  it('rechaza lo que falta o viene vacío', () => {
    expect(parseTeamQuery(null)).toBeNull()
    expect(parseTeamQuery('')).toBeNull()
    expect(parseTeamQuery(',')).toBeNull()
  })

  it('rechaza un id que no es de misión, aunque los demás valgan', () => {
    expect(parseTeamQuery('1,abc')).toBeNull()
    expect(parseTeamQuery('1,2.5')).toBeNull()
    expect(parseTeamQuery('1,,2')).toBeNull()
    expect(parseTeamQuery('1, 2')).toBeNull()
  })

  it('acepta 200 ids distintos y rechaza 201', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1))
    expect(MAX_TEAM_IDS).toBe(200)
    expect(parseTeamQuery(ids(200).join(','))).toHaveLength(200)
    expect(parseTeamQuery(ids(201).join(','))).toBeNull()
  })

  it('cuenta los ids distintos, no los repetidos', () => {
    const repeated = Array.from({ length: 300 }, () => '5').join(',')
    expect(parseTeamQuery(repeated)).toEqual(['5'])
  })
})
