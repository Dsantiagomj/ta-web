import type { CommentAuthor } from './types'

/** La cabeza del personaje de quien comenta o, sin ella, su inicial. */
export function CommentHead({ author }: { author: CommentAuthor }) {
  return (
    <span className="cmt-head" aria-hidden="true">
      {author.head ? (
        // La cabeza ya es un webp pequeño del sitio: next/image sumaría código a la guía.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={author.head} alt="" width={64} height={64} loading="lazy" decoding="async" />
      ) : (
        <span className="cmt-head__initial">{[...author.name][0]?.toUpperCase()}</span>
      )}
    </span>
  )
}
