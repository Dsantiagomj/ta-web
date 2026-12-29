import { PlanTag, type MemberPlan } from '@/components/members/premium/PremiumLock'

import { membersStrings } from '../members-strings'
import { PlayingAs } from '../room/PlayingAs'
import type { RoomPerson } from '../room/room-people'
import { AvatarButton } from './AvatarButton'
import { identityStrings as s } from './identity-strings'

export type IdentityCardProps = {
  name: string
  email: string
  avatar: string | null
  /** Cuándo se creó la cuenta (ISO 8601). */
  memberSince: string
  /** El plan, como etiqueta bajo el nombre. */
  plan: MemberPlan
  /** Los personajes de la cuenta, el principal primero. */
  people: RoomPerson[]
}

/**
 * De quién es la cuenta (S8), junto a su sala: la imagen (un botón para cambiarla, S6), el nombre,
 * que es el título de la página, el plan, con quién juega, el correo y desde cuándo está en la Torre.
 */
export function IdentityCard({
  name,
  email,
  avatar,
  memberSince,
  plan,
  people,
}: IdentityCardProps) {
  return (
    <header className="mb-id">
      <AvatarButton avatar={avatar} name={name} />
      <div className="mb-id__text">
        <h1
          className="mb-id__name"
          title={name}
          aria-label={`${membersStrings.accountTitle}: ${name}`}
        >
          {name}
        </h1>
        <p className="mb-id__plan">
          <PlanTag plan={plan} />
          <PlayingAs people={people} />
        </p>
        <p className="mb-id__mail">{email}</p>
        <p className="mb-id__since">{s.since(memberSince)}</p>
      </div>
    </header>
  )
}
