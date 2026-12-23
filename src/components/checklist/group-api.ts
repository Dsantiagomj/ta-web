// El cliente de `/api/grupos` (PREM-7, AGENTS.md, Members and progress): JSON, con la sesión de
// esta web, y los errores del servidor (`{ error: '<código>' }`) como `GroupError`.
import { apiFetch } from '@/lib/site/api-fetch'

export interface GroupMember {
  profile: string
  name: string
  head: string | null
  owner: boolean
  you: boolean
  /** Los stepId de esta checklist que ese personaje tiene hechos. */
  done: string[]
}

export interface Invite {
  code: string
  /** Cuándo caduca el enlace (ISO). */
  expiresAt: string
}

export interface Group {
  id: string
  /** Si quien mira creó el grupo. */
  owner: boolean
  /** El creador ya no tiene Premium: el grupo sigue, pero nadie nuevo entra. */
  paused: boolean
  max: number
  members: GroupMember[]
  /** Solo para el creador, y nunca en pausa. */
  invite: Invite | null
}

export interface GroupData {
  premium: boolean
  group: Group | null
}

export class GroupError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

/** Una llamada a la API: el cuerpo ya leído, o `null` si el servidor contestó 204. */
async function call(url: string, method?: string, json?: unknown): Promise<unknown> {
  const { ok, status, data: body } = await apiFetch(url, { method, json })
  if (ok) return body
  if (status === 0) throw new GroupError('network')
  if (status === 429) throw new GroupError('rate')
  throw new GroupError(typeof body?.error === 'string' ? body.error : 'other')
}

const isData = (value: unknown): value is GroupData =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as GroupData).premium === 'boolean' &&
  ((value as GroupData).group === null || typeof (value as GroupData).group === 'object')

function data(value: unknown): GroupData {
  if (!isData(value)) throw new GroupError('other')
  return value
}

export const groupsApi = {
  read: async (checklist: number, profile: string): Promise<GroupData> =>
    data(await call(`/api/grupos?checklist=${checklist}&profile=${encodeURIComponent(profile)}`)),
  create: async (checklist: number, profile: string): Promise<GroupData> =>
    data(await call('/api/grupos', 'POST', { checklist, profile })),
  renew: async (id: string): Promise<Invite> => {
    const body = (await call(`/api/grupos/${id}/enlace`, 'POST')) as {
      invite?: Invite
    } | null
    if (!body?.invite) throw new GroupError('other')
    return body.invite
  },
  remove: async (id: string): Promise<void> => {
    await call(`/api/grupos/${id}`, 'DELETE')
  },
  removeMember: async (id: string, profile: string): Promise<void> => {
    await call(`/api/grupos/${id}/miembros/${encodeURIComponent(profile)}`, 'DELETE')
  },
}
