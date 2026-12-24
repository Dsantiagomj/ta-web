// Los manejadores de POST /api/personajes y PATCH /api/personajes/[id] (PROG-9, S15). Mismo
// orden de comprobaciones que progress-http.ts, de la más barata a la más cara: cuentas
// encendidas (404), Origin (403), sesión (401), límite de peticiones (429), id (404), tipo y
// tamaño del cuerpo (415, 413), cuerpo (400) y, ya con la base, personaje propio (404), clase
// sin servidor (400 `missing_server`; en el POST, antes del límite) o límite de personajes (403
// `profile_limit`, o `premium_profile_limit` con Premium). Ninguna respuesta se guarda en una caché.

import { readJsonBody } from '@/lib/http/json'
import { reply } from '@/lib/http/reply'

import { isBreedId, isGender } from './breeds'
import {
  canWriteProfile,
  createProfile,
  parseProfileName,
  profileOf,
  updateProfile,
  type Profile,
  type ProfileChanges,
} from './profiles'
import { SHARED_LIMIT } from './rate-limit'
import { memberRoute, type RouteDeps } from './route'
import { isServer } from './servers'

export type ProfilesDeps = RouteDeps

/**
 * Un cuerpo válido es `{"name":"…","breedId":4,"gender":"f","server":"Tal Kasha"}`: 40
 * caracteres de nombre caben de sobra en 1 KiB.
 */
const MAX_BODY_BYTES = 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Lo que el cliente ve de un personaje. */
const view = ({ id, name, isDefault, breedId, gender, server }: Profile) => ({
  id,
  name,
  isDefault,
  breedId,
  gender,
  server,
})

const FIELDS = ['name', 'breedId', 'gender', 'server'] as const

const WRITE = { origin: true, limit: SHARED_LIMIT }

/**
 * El cuerpo ya validado, o la respuesta de error. `name` es obligatorio en el POST
 * (`requireName`); `breedId` (una clase conocida), `gender` (`m` o `f`) y `server` (uno de la
 * lista) son opcionales y aceptan `null` para quitarlos; que una clase lleve servidor lo mira
 * profiles.ts, con el personaje. Un PATCH lleva al menos un campo.
 */
async function readChanges(
  request: Request,
  { requireName = false } = {},
): Promise<ProfileChanges | Response> {
  const fields = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, keys: FIELDS })
  if (fields instanceof Response) return fields
  const changes: ProfileChanges = {}
  // Un PATCH vacío se trata como un nombre que falta: así responde igual que antes.
  if (requireName || 'name' in fields || Object.keys(fields).length === 0) {
    const name = parseProfileName(fields.name)
    if (name === null) return reply(400, { error: 'invalid_name' })
    changes.name = name
  }
  if ('breedId' in fields) {
    if (fields.breedId !== null && !isBreedId(fields.breedId)) {
      return reply(400, { error: 'invalid_breed' })
    }
    changes.breedId = fields.breedId
  }
  if ('gender' in fields) {
    if (fields.gender !== null && !isGender(fields.gender)) {
      return reply(400, { error: 'invalid_gender' })
    }
    changes.gender = fields.gender
  }
  if ('server' in fields) {
    if (fields.server !== null && !isServer(fields.server)) {
      return reply(400, { error: 'invalid_server' })
    }
    changes.server = fields.server
  }
  return changes
}

/** PATCH /api/personajes/[id]: cambia nombre, clase, sexo y/o servidor del personaje propio. */
export function handleProfilePatch(
  request: Request,
  id: string,
  deps: ProfilesDeps = {},
): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, premium }) => {
    if (!UUID.test(id)) return reply(404)
    const changes = await readChanges(request)
    if (changes instanceof Response) return changes
    if (!premium) {
      // Sin Premium, uno ajeno sigue siendo 404 y uno propio que no es el primero, solo lectura.
      if (!(await profileOf(memberId, id, db))) return reply(404)
      if (!(await canWriteProfile(memberId, id, false, db))) {
        return reply(403, { error: 'profile_read_only' })
      }
    }
    const result = await updateProfile(memberId, id, changes, db)
    if (result.ok) return reply(200, { profile: view(result.profile) })
    return result.error === 'not_found' ? reply(404) : reply(400, { error: result.error })
  })
}

/** POST /api/personajes: crea el personaje (nombre y, si vienen, clase, sexo y servidor). */
export function handleProfilePost(request: Request, deps: ProfilesDeps = {}): Promise<Response> {
  return memberRoute(request, deps, WRITE, async ({ db, memberId, now }) => {
    const changes = await readChanges(request, { requireName: true })
    if (changes instanceof Response) return changes
    const { name, ...rest } = changes
    const result = await createProfile(memberId, { ...rest, name: name! }, db, new Date(now))
    if (!result.ok) {
      return reply(result.error === 'missing_server' ? 400 : 403, { error: result.error })
    }
    return reply(201, { profile: view(result.profile) })
  })
}
