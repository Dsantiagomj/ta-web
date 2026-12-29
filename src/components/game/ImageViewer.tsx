'use client'

import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { IconButton } from '@/components/ui/IconButton'
import { uiStrings } from '@/components/ui/strings'

import { ChevronIcon, CloseIcon } from './icons'
import './image-viewer.css'
import { grow, shrink, slide } from './viewer-motion'

const f = uiStrings.figure

/** La imagen que enseña el visor, leída del enlace de la captura (Figure): el original. */
export interface Viewed {
  src: string
  alt: string
  width: number
  height: number
  caption?: string
  theme?: string
  mode?: string
  /** Su enlace en la página: de su miniatura sale la imagen, y recupera el foco al cerrar. */
  link: HTMLAnchorElement
  /** La miniatura ya bajada, que se ve mientras llega el original. */
  thumb?: string
}

/** El pie de la captura; sin él, lo que el paso dice justo antes de ella. */
function readCaption(link: HTMLAnchorElement): string | undefined {
  const own = link.closest('figure')?.querySelector('figcaption')?.textContent
  if (own) return own
  const step = link.closest('.qstep__body')
  let node: Element | null = step && link
  while (node && node.parentElement !== step) node = node.parentElement
  for (node = node?.previousElementSibling ?? null; node; node = node.previousElementSibling) {
    const line = node.matches('p') ? node : [...node.querySelectorAll('p')].at(-1)
    const text = line?.textContent?.trim()
    if (text) return text
  }
}

/** Lo que hace falta de la captura que se pulsó. */
export function readFigure(link: HTMLAnchorElement): Viewed {
  const image = link.querySelector('img')
  // El visor toma el tema y el modo de donde está la captura (las secciones de /sistema).
  const scope = link.closest<HTMLElement>('[data-theme]')
  // El tamaño del original (Figure); sin él, el de la miniatura, que tiene su proporción.
  const size = (name: 'width' | 'height') =>
    Number(link.getAttribute(`data-image-${name}`) ?? image?.getAttribute(name)) || 1
  return {
    src: link.href,
    alt: image?.alt ?? '',
    width: size('width'),
    height: size('height'),
    caption: readCaption(link),
    theme: scope?.dataset.theme,
    mode: scope?.dataset.mode,
    link,
    thumb: image?.currentSrc || undefined,
  }
}

/** Todas las capturas de la página que se ven, en orden: las plegadas no cuentan. */
const shots = () =>
  [...document.querySelectorAll<HTMLAnchorElement>('a[data-image-viewer]')].filter(
    (link) => link.checkVisibility?.() !== false,
  )

/**
 * El visor de capturas a pantalla completa (DESIGN.md, Figure). Se baja al abrir la primera:
 * PageEnhancements va en todas las páginas y la mayoría de las visitas no abre ninguna. La imagen
 * crece desde su sitio en la página y se pasa a la siguiente con los botones o las flechas.
 */
export function ImageViewer({ viewed }: { viewed: Viewed }) {
  const viewer = useRef<HTMLDialogElement>(null)
  const image = useRef<HTMLImageElement>(null)
  // Por dónde entra la que se enseña; null, desde su miniatura.
  const side = useRef<1 | -1 | null>(null)
  const [opened, setOpened] = useState(viewed)
  const [shown, setShown] = useState(viewed)
  const [links, setLinks] = useState(shots)
  // Otra captura pulsada en la página: el visor empieza en ella.
  if (opened !== viewed) {
    setOpened(viewed)
    setShown(viewed)
    setLinks(shots())
  }
  const at = links.indexOf(shown.link)

  // Sincroniza el visor con el <dialog> nativo antes de pintar: showModal() al elegir una imagen, y
  // la imagen sale de su miniatura o de su lado.
  useLayoutEffect(() => {
    if (!image.current) return
    if (side.current) return slide(image.current, side.current)
    if (!viewer.current?.open) viewer.current?.showModal()
    grow(image.current, shown.link.querySelector('img'))
  }, [shown])

  // Baja la siguiente mientras se mira esta: al pasar ya está.
  useEffect(() => {
    const next = links[at + 1]
    if (next) new Image().src = next.href
  }, [links, at])

  const go = (step: 1 | -1) => {
    const link = links[at + step]
    if (at < 0 || !link) return
    side.current = step
    setShown(readFigure(link))
  }
  const leave = () => {
    side.current = null
    if (image.current) shrink(image.current, shown.link.querySelector('img'))
  }
  const close = () => {
    leave()
    viewer.current?.close()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') go(1)
    if (event.key === 'ArrowLeft') go(-1)
  }

  // El clic fuera de la imagen cae en el propio <dialog>. Esc lo cierra el navegador, que antes
  // avisa con cancel.
  return (
    <dialog
      ref={viewer}
      className="viewer"
      aria-label={f.viewer}
      data-theme={shown.theme}
      data-mode={shown.mode}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      onKeyDown={onKeyDown}
      onCancel={leave}
      // La imagen se queda dentro del visor cerrado: así se ve salir (DESIGN.md, Motion).
      onClose={() => {
        side.current = null
        shown.link.focus({ preventScroll: true })
      }}
    >
      <IconButton label={f.close} icon={<CloseIcon />} className="viewer__close" onClick={close} />
      <figure className="viewer__figure" aria-live="polite">
        {/* El original, ajustado a la pantalla hasta el doble de su tamaño (image-viewer.css). */}
        <picture>
          <img
            // Cada una es otra imagen: la de antes no se queda a la vista mientras baja la nueva.
            key={shown.src}
            ref={image}
            src={shown.src}
            alt={shown.alt}
            width={shown.width}
            height={shown.height}
            className="viewer__image"
            style={
              {
                '--w': shown.width,
                '--h': shown.height,
                '--thumb': shown.thumb && `url(${JSON.stringify(shown.thumb)})`,
              } as CSSProperties
            }
          />
        </picture>
        {shown.caption && <figcaption className="viewer__caption">{shown.caption}</figcaption>}
      </figure>
      {links.length > 1 && (
        <>
          <IconButton
            label={f.previous}
            icon={<ChevronIcon back />}
            className="viewer__step viewer__step--previous"
            aria-disabled={at <= 0}
            onClick={() => go(-1)}
          />
          <IconButton
            label={f.next}
            icon={<ChevronIcon />}
            className="viewer__step viewer__step--next"
            aria-disabled={at === links.length - 1}
            onClick={() => go(1)}
          />
        </>
      )}
    </dialog>
  )
}
