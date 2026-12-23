import { StaticImg } from '@/components/site/StaticImg'

import { authorText, imageSrc, leftText, personText, spotsText, targetText } from './logic'
import { boardStrings as s } from './strings'
import type { BoardPerson, BoardPost, BoardTarget } from './types'

type Size = 'xs' | 'sm' | 'md'

/** La cabeza de la clase de un personaje; sin clase, su inicial. */
export function Face({
  person,
  size,
}: {
  person: Pick<BoardPerson, 'head' | 'name'>
  size?: Size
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

const ICONS = { quest: ['/img/game/mision.webp', 70], step: ['/img/game/logro.webp', 28] } as const

/** Qué se busca: el jefe de la mazmorra, o el icono del juego de las misiones y los logros. */
export function TargetArt({ target, size }: { target: BoardTarget; size?: 'sm' | 'lg' }) {
  const { image, kind } = target
  const [icon, side] = ICONS[kind === 'step' ? 'step' : 'quest']
  return (
    <span className={size ? `tb-art tb-art--${size}` : 'tb-art'} aria-hidden="true">
      {image ? (
        <StaticImg src={imageSrc(image, 76)} width={image.width} height={image.height} />
      ) : (
        <StaticImg className="tb-art__icon" src={icon} width={side} height={side} />
      )}
    </span>
  )
}

/** Quién va y los huecos que quedan. */
export function Slots({ post, size }: { post: BoardPost; size?: Size }) {
  const free = post.state === 'open' ? post.missing : 0
  return (
    <span className="tb-slots" aria-hidden="true">
      {[post.author, ...post.joined].map((person) => (
        <Face key={person.id} person={person} size={size} />
      ))}
      {Array.from({ length: free }, (_, i) => (
        <span key={i} className={`tb-face tb-face--none${size ? ` tb-face--${size}` : ''}`} />
      ))}
    </span>
  )
}

/** Un anuncio en una lista. En su sitio manda quién busca; `wide`, qué se busca. */
export function PostRow({
  post,
  wide,
  current,
  here,
  server,
  now,
  onOpen,
}: {
  post: BoardPost
  wide: boolean
  /** El que está abierto al lado de la lista. */
  current?: boolean
  /** La dirección del sitio del que es la lista. */
  here?: string
  /** La lista mezcla servidores: cada uno dice el suyo. */
  server?: boolean
  now: number
  onOpen: (post: BoardPost) => void
}) {
  const { author, target } = post
  const left = leftText(post, now)
  const kind = s.kinds[target.kind]
  return (
    <li className="tb-ad" data-post={post.id} data-open={current ? '' : undefined}>
      <div className="tb-ad__in">
        {wide ? <TargetArt target={target} /> : <Face person={author} size="md" />}
        <div className="tb-ad__x">
          <p className="tb-ad__h">
            <button
              type="button"
              className="tb-ad__t"
              aria-current={current || undefined}
              onClick={() => onOpen(post)}
            >
              {wide ? target.name : author.name}
            </button>
            {post.mine && <span className="tb-tag">{s.mine}</span>}
            {post.unread && <span className="tb-tag tb-tag--new">{s.replied}</span>}
          </p>
          <p className="tb-ad__s">{wide ? targetText(target, here) : personText(author)}</p>
          {!wide && (
            <p className="tb-ad__for">
              {kind}: <b>{target.name}</b>
            </p>
          )}
          <p className="tb-ad__d">{post.body}</p>
          {post.waiting.length > 0 && (
            <p className="tb-ad__w">{s.canAdd(post.waiting.map(({ name }) => name))}</p>
          )}
          <p className="tb-ad__f">
            {wide && (
              <span className="tb-ad__by">
                {authorText(author)}
                {server && ` · ${post.server}`}
              </span>
            )}
            <span className="tb-ad__n">
              <Slots post={post} size="xs" />
              <b data-off={post.state === 'open' ? undefined : ''}>{spotsText(post)}</b>
            </span>
            {left && <span>{left}</span>}
          </p>
        </div>
      </div>
    </li>
  )
}
