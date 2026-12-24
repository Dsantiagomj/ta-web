import { StaticImg } from '@/components/site/StaticImg'

export type FaceSize = 'xs' | 'sm' | 'md'

/** La cabeza de la clase de un personaje; sin clase, su inicial. */
export function Face({
  person,
  size,
}: {
  person: { name: string; head: string | null }
  size?: FaceSize
}) {
  return (
    <span className={size ? `tb-face tb-face--${size}` : 'tb-face'} aria-hidden="true">
      {person.head ? (
        <StaticImg src={person.head} width={64} height={64} />
      ) : (
        person.name.slice(0, 1).toUpperCase()
      )}
    </span>
  )
}
