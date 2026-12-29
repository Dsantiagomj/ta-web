import type { SceneArt } from './scene-art'

/**
 * Un dibujo de las escenas de la portada, siempre decorativo. Con `later` no se pide hasta que
 * su isla lo enciende (wake, en scene-ui.ts): son los de las escenas que aún no se ven.
 */
export function SceneImg({
  art,
  sizes,
  later = false,
  className,
  ...data
}: {
  art: SceneArt
  sizes?: string
  later?: boolean
  className?: string
} & Record<`data-${string}`, string | undefined>) {
  const { src, width, height, srcSet } = art
  const size = { width, height, sizes: srcSet && sizes, className }
  return later ? (
    // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
    <img alt="" {...data} {...size} data-src={src} data-srcset={srcSet} decoding="async" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
    <img alt="" {...data} {...size} src={src} srcSet={srcSet} decoding="async" loading="lazy" />
  )
}
