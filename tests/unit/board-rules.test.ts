import { describe, expect, it } from 'vitest'

import {
  BOARD_LIMITS,
  CLOSED_THREAD_MS,
  DEFAULT_POST_BODY,
  MAX_OPEN_POSTS,
  POST_TTL_MS,
  boardRateKeys,
  parseLevel,
  parseMessageBody,
  parseNeeded,
  parsePostBody,
  parseTarget,
  postPhase,
} from '@/lib/board/rules'

const DAY = 24 * 60 * 60_000
const STEP = '0b0e8f5e-6a0e-4c0e-9d53-2a9f3f6f7a10'

// Las reglas del dueño (2026-12-23): 3 días por anuncio, 7 más para leer la conversación cerrada
// y 5 anuncios abiertos por cuenta.
describe('las cifras del tablero', () => {
  it('son las que aprobó el dueño', () => {
    expect(POST_TTL_MS).toBe(3 * DAY)
    expect(CLOSED_THREAD_MS).toBe(7 * DAY)
    expect(MAX_OPEN_POSTS).toBe(5)
  })

  it('limita anuncios por día, y mensajes y reportes por hora', () => {
    expect(BOARD_LIMITS.publish).toEqual({ max: 5, windowMs: DAY })
    expect(BOARD_LIMITS.message).toEqual({ max: 30, windowMs: 60 * 60_000 })
    expect(BOARD_LIMITS.report).toEqual({ max: 20, windowMs: 60 * 60_000 })
  })
})

describe('postPhase', () => {
  const expiresAt = new Date('2027-01-10T12:00:00.000Z')
  const at = (offset: number) => expiresAt.getTime() + offset

  it('está vivo hasta el instante en que caduca', () => {
    expect(postPhase(expiresAt, at(-1))).toBe('live')
    expect(postPhase(expiresAt, at(0))).toBe('closed')
  })

  it('caducado se puede leer 7 días, y después no', () => {
    expect(postPhase(expiresAt, at(7 * DAY - 1))).toBe('closed')
    expect(postPhase(expiresAt, at(7 * DAY))).toBe('gone')
  })
})

describe('parseTarget', () => {
  it('acepta una mazmorra y una misión por su id de DofusDB, y un paso por su stepId', () => {
    expect(parseTarget('dungeon', '104')).toEqual({ kind: 'dungeon', ref: '104' })
    expect(parseTarget('quest', '1629')).toEqual({ kind: 'quest', ref: '1629' })
    expect(parseTarget('step', STEP)).toEqual({ kind: 'step', ref: STEP })
  })

  it('no hay dos formas de escribir el mismo destino', () => {
    for (const ref of ['0104', '+104', '1e3', ' 104', '104 ', '0', '-1', '1.5', '99999999999']) {
      expect(parseTarget('dungeon', ref), ref).toBeNull()
      expect(parseTarget('quest', ref), ref).toBeNull()
    }
    expect(parseTarget('step', STEP.toUpperCase())).toBeNull()
  })

  it('rechaza un tipo inventado y una referencia de otro tipo', () => {
    expect(parseTarget('guide', '104')).toBeNull()
    expect(parseTarget('toString', '104')).toBeNull()
    expect(parseTarget('step', '9')).toBeNull()
    expect(parseTarget('quest', STEP)).toBeNull()
    expect(parseTarget('dungeon', 104)).toBeNull()
    expect(parseTarget(undefined, undefined)).toBeNull()
  })
})

describe('lo que se escribe en el formulario', () => {
  it('el nivel va de 1 a 200 y la gente que falta de 1 a 7', () => {
    expect([1, 200].map(parseLevel)).toEqual([1, 200])
    expect([1, 7].map(parseNeeded)).toEqual([1, 7])
    for (const bad of [0, 201, 1.5, '200', null, undefined, NaN]) expect(parseLevel(bad)).toBeNull()
    for (const bad of [0, 8, 1.5, '3', null, undefined, NaN]) expect(parseNeeded(bad)).toBeNull()
  })

  it('el texto del anuncio llega a 280 caracteres y vacío toma el de siempre', () => {
    expect(parsePostBody('  Curo y tengo paciencia. ')).toBe('Curo y tengo paciencia.')
    expect(parsePostBody('💰'.repeat(280))).toBe('💰'.repeat(280))
    expect(parsePostBody('a'.repeat(281))).toBeNull()
    expect(parsePostBody(' \n ')).toBe(DEFAULT_POST_BODY)
    expect(parsePostBody('')).toBe(DEFAULT_POST_BODY)
    expect(parsePostBody(undefined)).toBeNull()
    expect(parsePostBody(42)).toBeNull()
  })

  it('un mensaje llega a 500 caracteres y nunca va vacío', () => {
    expect(parseMessageBody('a'.repeat(500))).toBe('a'.repeat(500))
    expect(parseMessageBody('a'.repeat(501))).toBeNull()
    expect(parseMessageBody('  ')).toBeNull()
  })

  it('un mensaje de caracteres invisibles es un mensaje vacío', () => {
    expect(parseMessageBody('\u200b\u2060\ufeff')).toBeNull()
    expect(parsePostBody('\u200b')).toBe(DEFAULT_POST_BODY)
  })
})

describe('boardRateKeys', () => {
  it('nombra los contadores del miembro que se borran con su cuenta', () => {
    expect(boardRateKeys('m1')).toEqual([
      'board-publish:m1',
      'board-edits:m1',
      'board-messages:m1',
      'board-reports:m1',
    ])
  })
})
