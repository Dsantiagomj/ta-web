'use client'

import { type CSSProperties, type ComponentType, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { IconButton } from '@/components/ui/IconButton'
import { uiStrings } from '@/components/ui/strings'

import { CloseIcon } from './icons'
import { gameStrings } from './strings'

const s = gameStrings.coordinates
const f = uiStrings.figure
const TOAST_MS = 4000
const COPIED_MS = 1600

/** La imagen que enseña el visor, leída del enlace de la captura (Figure): el original. */
interface Viewed {
  src: string
  alt: string
  width: number
  height: number
  caption?: string
  theme?: string
  mode?: string
}

/**
 * La única isla de las páginas de guía (DESIGN.md, Coordinates chip, Video facade, Figure
 * y Quest header). Se pinta una vez por página y escucha con delegación: copia el
 * data-copy de los chips de coordenadas y de los objetos, cambia el enlace de un vídeo por su reproductor,
 * abre las capturas en un visor a pantalla completa, abre y cierra la bolsa de
 * recompensas y abre la ficha del logro desde 64rem. Sin ella, los chips son texto, el vídeo un enlace, la captura un enlace a su
 * archivo y la lista de la bolsa se ve abierta.
 */
export function PageEnhancements() {
  const [message, setMessage] = useState('')
  const [viewed, setViewed] = useState<Viewed | null>(null)
  const viewer = useRef<HTMLDialogElement>(null)
  // El enlace que abrió el visor: recupera el foco al cerrarlo.
  const opener = useRef<HTMLElement | null>(null)
  // Los comentarios (DESIGN.md, Quest comments): su módulo llega con import() al acercarse.
  const [comments, setComments] = useState<{
    mount: Element
    Island: ComponentType<{ guideId: number }>
  } | null>(null)

  // Sincroniza con el DOM: un IntersectionObserver carga la isla de comentarios al acercarse.
  useEffect(() => {
    const mount = document.querySelector<HTMLElement>('[data-comments]')
    if (!mount) return
    let alive = true
    let watcher: IntersectionObserver | undefined
    const load = () =>
      void import('./comments/CommentsIsland').then((m) => {
        if (alive) setComments({ mount, Island: m.CommentsIsland })
      })
    const watch = () => {
      if (!('IntersectionObserver' in window)) return load()
      watcher = new IntersectionObserver(
        (seen) => {
          if (!seen.some((e) => e.isIntersecting)) return
          watcher?.disconnect()
          load()
        },
        { rootMargin: '800px 0px' },
      )
      watcher.observe(mount)
    }
    // En la beta la sección llega oculta: solo se abre (y se vigila) si hay sesión.
    const section = mount.closest('section')
    if (section?.hidden) {
      void import('./comments/beta-reveal')
        .then(({ revealForMember }) => revealForMember(section))
        .then((open) => {
          if (open && alive) watch()
        })
    } else watch()
    return () => {
      alive = false
      watcher?.disconnect()
    }
  }, [])

  // Sincroniza el visor con el <dialog> nativo: showModal() al elegir una imagen.
  useEffect(() => {
    if (viewed && !viewer.current?.open) viewer.current?.showModal()
  }, [viewed])

  // Escucha los clics y las teclas del documento (delegación) y usa el portapapeles.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const say = (text: string) => {
      setMessage(text)
      clearTimeout(timer)
      timer = setTimeout(() => setMessage(''), TOAST_MS)
    }

    // Cada chip pasa de texto a botón; el nombre empieza por el texto visible.
    for (const node of document.querySelectorAll<HTMLElement>('[data-copy]')) {
      node.setAttribute('role', 'button')
      node.tabIndex = 0
      if (node.dataset.copyLabel) node.setAttribute('aria-label', node.dataset.copyLabel)
    }

    const copy = async (node: HTMLElement) => {
      const command = node.dataset.copy ?? ''
      try {
        await navigator.clipboard.writeText(command)
        say(s.copied(command))
        // El icono de copiar pasa a ser una marca un momento (game.css, objetos que se copian).
        node.dataset.copied = ''
        setTimeout(() => delete node.dataset.copied, COPIED_MS)
      } catch {
        say(node.dataset.copyFailed ?? s.copyFailed(command))
      }
    }

    const play = (link: HTMLAnchorElement) => {
      const player = document.createElement('iframe')
      player.src = link.dataset.videoEmbed ?? ''
      player.title = link.dataset.videoTitle ?? ''
      player.allow = 'autoplay; encrypted-media; picture-in-picture'
      player.allowFullscreen = true
      player.className = 'video__player'
      // Inerte en vez de quitarlo (el nodo es de React) o de ocultarlo: la portada sigue
      // debajo mientras el reproductor entra con su fundido, fuera del tabulador y del lector.
      link.inert = true
      link.after(player)
      player.focus()
    }

    const view = (link: HTMLAnchorElement) => {
      const image = link.querySelector('img')
      // El visor toma el tema y el modo de donde está la captura (las secciones de /sistema).
      const scope = link.closest<HTMLElement>('[data-theme]')
      // El tamaño del original (Figure); sin él, el de la miniatura, que tiene su proporción.
      const size = (name: 'width' | 'height') =>
        Number(link.getAttribute(`data-image-${name}`) ?? image?.getAttribute(name)) || 1
      opener.current = link
      setViewed({
        src: link.href,
        alt: image?.alt ?? '',
        width: size('width'),
        height: size('height'),
        caption: link.closest('figure')?.querySelector('figcaption')?.textContent ?? undefined,
        theme: scope?.dataset.theme,
        mode: scope?.dataset.mode,
      })
    }

    // La bolsa: un botón de divulgación. El estado vive en su aria-expanded, y el CSS
    // enseña la lista según él (game.css, data-js).
    const bagButton = (bag: Element) => bag.querySelector('button')
    // Abierta, la lista sale del borde izquierdo de la bolsa; si así no cabe en la ventana
    // (con 16px de margen), se corre a la izquierda lo que sobra. offsetWidth es su ancho
    // sin la escala de la entrada.
    const placeBag = (bag: Element) => {
      const list = bag.querySelector<HTMLElement>('.bag__list')
      if (!list) return
      const room = document.documentElement.clientWidth - 16
      const over = bag.getBoundingClientRect().left + list.offsetWidth - room
      list.style.setProperty('--bag-shift', String(Math.max(0, Math.ceil(over))))
    }
    const setBag = (bag: Element, open: boolean) => {
      bagButton(bag)?.setAttribute('aria-expanded', String(open))
      if (open) placeBag(bag)
    }
    const openBags = () =>
      [...document.querySelectorAll('[data-bag] > [aria-expanded="true"]')].flatMap((button) =>
        button.parentElement ? [button.parentElement] : [],
      )

    // La ficha de la página del logro (achievement.css): desde 64rem es una columna abierta
    // al lado de las misiones; el CSS ya la enseña así, y aquí sus <details> pasan a estar
    // abiertos, para que lo diga su estado, y su título deja de plegarla. Debajo se pliegan.
    const wide = window.matchMedia('(min-width: 64rem)')
    const placeSheet = () => {
      for (const fold of document.querySelectorAll<HTMLDetailsElement>('details[data-sheet]')) {
        fold.open = wide.matches
      }
    }
    placeSheet()

    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (wide.matches && target?.closest('details[data-sheet] > summary')) {
        event.preventDefault()
        return
      }
      // Un clic fuera de una bolsa abierta la cierra; en su botón, la abre o la cierra.
      const bag = target?.closest('[data-bag]')
      for (const open of openBags()) if (open !== bag) setBag(open, false)
      if (bag && target?.closest('.bag__btn')) {
        setBag(bag, bagButton(bag)?.getAttribute('aria-expanded') !== 'true')
        return
      }
      const copyNode = target?.closest<HTMLElement>('[data-copy]')
      if (copyNode) {
        event.preventDefault()
        void copy(copyNode)
        return
      }
      // Con una tecla modificadora, los enlaces abren su destino como cualquier otro.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const video = target?.closest<HTMLAnchorElement>('a[data-video-embed]')
      if (video) {
        event.preventDefault()
        play(video)
        return
      }
      const figure = target?.closest<HTMLAnchorElement>('a[data-image-viewer]')
      if (figure) {
        event.preventDefault()
        view(figure)
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      // Esc cierra la bolsa; si el foco estaba dentro, vuelve a su botón.
      if (event.key === 'Escape') {
        for (const open of openBags()) {
          setBag(open, false)
          if (open.contains(document.activeElement)) bagButton(open)?.focus()
        }
        return
      }
      if (event.key !== 'Enter' && event.key !== ' ') return
      const node =
        event.target instanceof Element ? event.target.closest<HTMLElement>('[data-copy]') : null
      if (!node) return
      event.preventDefault()
      void copy(node)
    }

    // El foco que sale de una bolsa abierta la cierra.
    const onFocusOut = (event: FocusEvent) => {
      const bag = event.target instanceof Element ? event.target.closest('[data-bag]') : null
      const next = event.relatedTarget
      if (bag && next instanceof Node && !bag.contains(next)) setBag(bag, false)
    }

    // La ventana cambia de tamaño (o el móvil gira) con una bolsa abierta: su lista se vuelve
    // a colocar, para que no se quede con el desplazamiento de antes y se salga.
    const onResize = () => {
      for (const open of openBags()) placeBag(open)
    }

    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('focusout', onFocusOut)
    window.addEventListener('resize', onResize)
    wide.addEventListener('change', placeSheet)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('resize', onResize)
      wide.removeEventListener('change', placeSheet)
    }
  }, [])

  const close = () => viewer.current?.close()

  return (
    <>
      {comments &&
        createPortal(
          <comments.Island guideId={Number(comments.mount.getAttribute('data-comments'))} />,
          comments.mount,
        )}
      <p role="status" className="toast" data-visible={message ? '' : undefined}>
        {message}
      </p>
      {/* Esc lo cierra el navegador; el clic fuera de la imagen cae en el propio <dialog>. */}
      <dialog
        ref={viewer}
        className="viewer"
        aria-label={f.viewer}
        data-theme={viewed?.theme}
        data-mode={viewed?.mode}
        onClick={(event) => {
          if (event.target === event.currentTarget) close()
        }}
        // La imagen se queda dentro del visor cerrado: así se ve salir (DESIGN.md, Motion).
        onClose={() => opener.current?.focus()}
      >
        {viewed && (
          <>
            <IconButton
              label={f.close}
              icon={<CloseIcon />}
              className="viewer__close"
              onClick={close}
            />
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
          </>
        )}
      </dialog>
    </>
  )
}
