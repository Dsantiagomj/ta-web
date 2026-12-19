import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { EXPORT_VERSION, exportAccountData } from '@/lib/members/account-data'
import { createGroup, joinGroup } from '@/lib/members/groups'
import { member, memberEntitlement, memberGroup, memberProfile } from '@/lib/members/schema'

import { startPayload } from './payload'

// PREM-7. La exportación de la cuenta (versión 4) lista los grupos del propio miembro y nada de
// los demás miembros.
const NOW = new Date('2027-01-15T12:00:00.000Z')
let payload: Payload
const created: string[] = []

async function newMember(name: string) {
  const db = payload.db.drizzle
  const id = `exp-grupo-${randomUUID()}`
  await db.insert(member).values({ id, name, email: `${id}@torrentearcano.test` })
  created.push(id)
  await db
    .insert(memberEntitlement)
    .values({ memberId: id, source: 'manual', plan: 'beta', status: 'active' })
  const [profile] = await db
    .insert(memberProfile)
    .values({ memberId: id, name: `Personaje de ${name}`, breedId: 1, isDefault: true })
    .returning({ id: memberProfile.id })
  return { id, profile: profile!.id }
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  if (created.length > 0) await payload.db.drizzle.delete(member).where(inArray(member.id, created))
})

describe('exportAccountData con grupos', () => {
  it('sube a la versión 4', () => {
    expect(EXPORT_VERSION).toBe(4)
  })

  it('sin grupos lista un arreglo vacío', async () => {
    const solo = await newMember('Sola')
    const data = await exportAccountData(payload.db.drizzle, solo.id, NOW)
    expect(data?.version).toBe(4)
    expect(data?.groups).toEqual([])
  })

  it('lista los grupos del miembro con checklist, personaje, si es dueño y cuándo entró, y nada de los demás', async () => {
    const db = payload.db.drizzle
    const owner = await newMember('Dueña')
    const guest = await newMember('Invitada')
    const made = await createGroup(
      db,
      { memberId: owner.id, profileId: owner.profile, checklistId: 920_001 },
      NOW,
    )
    if (!made.ok) throw new Error('No creó el grupo')
    const [group] = await db.select().from(memberGroup).where(eq(memberGroup.id, made.groupId))
    const joined = await joinGroup(
      db,
      { code: group!.inviteCode, memberId: guest.id, profileId: guest.profile },
      NOW,
    )
    expect(joined.ok).toBe(true)

    const ownerData = await exportAccountData(db, owner.id, NOW)
    expect(ownerData?.groups).toEqual([
      { checklistId: 920_001, profileId: owner.profile, owner: true, joinedAt: expect.any(String) },
    ])
    const guestData = await exportAccountData(db, guest.id, NOW)
    expect(guestData?.groups).toEqual([
      {
        checklistId: 920_001,
        profileId: guest.profile,
        owner: false,
        joinedAt: expect.any(String),
      },
    ])
    // Nada de otros miembros: ni sus ids, ni sus nombres, ni el código del enlace.
    const text = JSON.stringify(guestData?.groups)
    expect(text).not.toContain(owner.profile)
    expect(text).not.toContain(owner.id)
    expect(text).not.toContain('Dueña')
    expect(text).not.toContain(group!.inviteCode)
    expect(new Date(guestData!.groups[0]!.joinedAt).toString()).not.toBe('Invalid Date')
  })
})
