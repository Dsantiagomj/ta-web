import { AvatarButton } from './AvatarButton'
import { identityStrings as s } from './identity-strings'

export type IdentityCardProps = {
  name: string
  email: string
  avatar: string | null
  /** Cuándo se creó la cuenta (ISO 8601). */
  memberSince: string
}

/**
 * La tarjeta de la cuenta (S8), a la izquierda de las tres pestañas: una franja con el paisaje
 * de Astrub, la imagen de la cuenta (un botón para cambiarla, S6), el nombre, el correo y desde
 * cuándo está en la Torre. En pantallas estrechas va arriba, en una fila.
 */
export function IdentityCard({ name, email, avatar, memberSince }: IdentityCardProps) {
  return (
    <aside className="mb-id" aria-label={s.cardLabel}>
      <div className="mb-id__band" aria-hidden="true" />
      <AvatarButton avatar={avatar} name={name} />
      <strong className="mb-id__name">{name}</strong>
      <span className="mb-id__mail">{email}</span>
      <span className="mb-id__since">{s.since(memberSince)}</span>
    </aside>
  )
}
