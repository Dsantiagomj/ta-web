// La partida en curso, que el servidor no guarda: va y viene cifrada (AES-256-GCM) en un token que
// el navegador devuelve con cada respuesta, y así no puede ver las rondas ni ponerse los puntos.
// Repetir un token viejo repite esa ronda; sin clasificación, quien lo haga solo se engaña a sí
// mismo.
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto'

import { sameSecret } from '../http/same-secret'
import type { Game, Mode } from './rules'

export type Play = {
  game: Game
  mode: Mode
  /** El día en que empezó. */
  day: string
  /** Las posiciones de sus rondas en el catálogo. */
  rounds: number[]
  at: number
  total: number
  /** Los nombres fallados en esta ronda. */
  misses: number
}

const keyFor = (secret: string, use: 'partida' | 'cookie') =>
  Buffer.from(hkdfSync('sha256', secret, '', `ta-juegos:${use}`, 32))

const IV = 12
const TAG = 16

export function sealPlay(play: Play, secret: string): string {
  const iv = randomBytes(IV)
  const cipher = createCipheriv('aes-256-gcm', keyFor(secret, 'partida'), iv)
  const sealed = Buffer.concat([cipher.update(JSON.stringify(play), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64url')
}

/** La partida de un token nuestro; `null` si no lo es. */
export function openPlay(token: unknown, secret: string): Play | null {
  if (typeof token !== 'string') return null
  const bytes = Buffer.from(token, 'base64url')
  if (bytes.length <= IV + TAG) return null
  const decipher = createDecipheriv('aes-256-gcm', keyFor(secret, 'partida'), bytes.subarray(0, IV))
  decipher.setAuthTag(bytes.subarray(IV, IV + TAG))
  try {
    const opened = Buffer.concat([decipher.update(bytes.subarray(IV + TAG)), decipher.final()])
    return JSON.parse(opened.toString('utf8')) as Play
  } catch {
    return null
  }
}

export const signText = (text: string, secret: string) =>
  createHmac('sha256', keyFor(secret, 'cookie')).update(text).digest('base64url')

export const isSigned = (text: string, signature: string, secret: string) =>
  sameSecret(signature, signText(text, secret))
