'use client'

import { type ComponentType, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { copyText } from '@/components/ui/copy-text'
import { prepareToast } from '@/components/ui/toast'

import { copyButtons } from './copy-buttons'
import type { ImageViewer, Viewed } from './ImageViewer'
import { gameStrings } from './strings'

const s = gameStrings.coordinates
const COPIED_MS = 1600

/**
 * La única isla de las páginas de guía (DESIGN.md, Coordinates chip, Video facade, Figure
 * y Quest header). Se pinta una vez por página y escucha con delegación: copia el
 * data-copy de los chips de coordenadas y de los objetos, cambia el enlace de un vídeo por su reproductor,
 * abre las capturas en un visor a pantalla completa, abre y cierra la bolsa de
 * recompensas y abre la ficha del logro desde 64rem. Sin ella, los chips son texto, el vídeo un enlace, la captura un enlace a su
 * archivo y la lista de la bolsa se ve abierta.
 */
export function PageEnhancements() {
  // El visor de capturas: su módulo llega con import() al abrir la primera.
  const [viewer, setViewer] = useState<{ Viewer: typeof ImageViewer; viewed: Viewed } | null>(null)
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

  // Escucha los clics y las teclas del documento (delegación) y usa el portapapeles.
  useEffect(() => {
    prepareToast()
    copyButtons(document)

    const copy = async (node: HTMLElement) => {
      const command = node.dataset.copy ?? ''
      const ok = await copyText(command, {
        copied: s.copied(command),
        failed: node.dataset.copyFailed ?? s.copyFailed(command),
      })
      if (!ok) return
      // El icono de copiar pasa a ser una marca un momento (game.css, objetos que se copian).
      node.dataset.copied = ''
      setTimeout(() => delete node.dataset.copied, COPIED_MS)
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

    const view = (link: HTMLAnchorElement) =>
      import('./ImageViewer').then(
        (m) => setViewer({ Viewer: m.ImageViewer, viewed: m.readFigure(link) }),
        // Si no se puede bajar, el enlace hace lo suyo, como sin JavaScript.
        () => location.assign(link.href),
      )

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
      // Safari no enfoca un enlace al pulsarlo, y su viaje a la otra guía depende del foco
      // (quest-end.pcss).
      target?.closest<HTMLElement>('.fin__next, .lo__go, .lo-quest h3 a')?.focus({
        preventScroll: true,
      })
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
        void view(figure)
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
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('resize', onResize)
      wide.removeEventListener('change', placeSheet)
    }
  }, [])

  return (
    <>
      {comments &&
        createPortal(
          <comments.Island guideId={Number(comments.mount.getAttribute('data-comments'))} />,
          comments.mount,
        )}
      {viewer && <viewer.Viewer viewed={viewer.viewed} />}
    </>
  )
}
