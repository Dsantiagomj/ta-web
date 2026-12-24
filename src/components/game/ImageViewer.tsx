'use client'

import { type CSSProperties, useEffect, useRef } from 'react'

import { IconButton } from '@/components/ui/IconButton'
import { uiStrings } from '@/components/ui/strings'

import { CloseIcon } from './icons'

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
  /** El enlace que abrió el visor: recupera el foco al cerrarlo. */
  opener: HTMLElement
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
    caption: link.closest('figure')?.querySelector('figcaption')?.textContent ?? undefined,
    theme: scope?.dataset.theme,
    mode: scope?.dataset.mode,
    opener: link,
  }
}

/**
 * El visor de capturas a pantalla completa (DESIGN.md, Figure). Se baja al abrir la primera:
 * PageEnhancements va en todas las páginas y la mayoría de las visitas no abre ninguna.
 */
export function ImageViewer({ viewed }: { viewed: Viewed }) {
  const viewer = useRef<HTMLDialogElement>(null)

  // Sincroniza el visor con el <dialog> nativo: showModal() al elegir una imagen.
  useEffect(() => {
    if (!viewer.current?.open) viewer.current?.showModal()
  }, [viewed])

  const close = () => viewer.current?.close()

  // Esc lo cierra el navegador; el clic fuera de la imagen cae en el propio <dialog>.
  return (
    <dialog
      ref={viewer}
      className="viewer"
      aria-label={f.viewer}
      data-theme={viewed.theme}
      data-mode={viewed.mode}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      // La imagen se queda dentro del visor cerrado: así se ve salir (DESIGN.md, Motion).
      onClose={() => viewed.opener.focus()}
    >
      <IconButton label={f.close} icon={<CloseIcon />} className="viewer__close" onClick={close} />
      <figure className="viewer__figure">
        {/* El original, ajustado a la pantalla hasta el doble de su tamaño (ui.css). */}
        <picture>
          <img
            src={viewed.src}
            alt={viewed.alt}
            width={viewed.width}
            height={viewed.height}
            className="viewer__image"
            style={{ '--w': viewed.width, '--h': viewed.height } as CSSProperties}
          />
        </picture>
        {viewed.caption && <figcaption>{viewed.caption}</figcaption>}
      </figure>
    </dialog>
  )
}
