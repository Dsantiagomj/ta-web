'use client'

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { searchStrings } from '@/lib/admin/nav-strings'

import { NavIcon } from './icons'

// El botón «Buscar en el panel» del menú y sus atajos: Ctrl K (Cmd K en Mac) y «/», que no
// valen mientras escribes en un campo. El cuadro de búsqueda se descarga al abrirlo por
// primera vez: quien no busca no lo paga.

const PanelSearchDialog = lazy(() => import('./PanelSearchDialog'))

/** Si el foco está en algo donde se escribe: un campo, un texto enriquecido (contenteditable). */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

const noSubscribe = () => () => {}
const isMac = () => /mac|iphone|ipad/i.test(navigator.platform)

export function PanelSearch() {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  // El servidor no sabe el sistema: al hidratar sale «Ctrl K» y en Mac pasa a «⌘ K».
  const mac = useSyncExternalStore(noSubscribe, isMac, () => false)

  // Cada apertura monta el cuadro de nuevo (key), así empieza vacío sin copiar estado en un efecto.
  const [session, setSession] = useState(0)
  const isOpen = useRef(false)
  const button = useRef<HTMLButtonElement>(null)
  const show = useCallback(() => {
    if (isOpen.current) return
    isOpen.current = true
    setSession((value) => value + 1)
    setLoaded(true)
    setOpen(true)
  }, [])
  const hide = useCallback(() => {
    isOpen.current = false
    setOpen(false)
  }, [])

  // Atajo global del navegador: Ctrl K, Cmd K y «/» (fuera de un campo) abren el buscador.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const combo = event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)
      const slash =
        event.key === '/' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isTyping(event.target)
      if (!combo && !slash) return
      event.preventDefault()
      show()
    }
    window.addEventListener('keydown', onKey)
    // Las pruebas esperan a esta marca antes de usar el atajo.
    button.current?.setAttribute('data-ready', '')
    return () => window.removeEventListener('keydown', onKey)
  }, [show])

  return (
    <>
      <button ref={button} type="button" className="ta-find" aria-haspopup="dialog" onClick={show}>
        <NavIcon name="search" />
        <span className="ta-find__text">{searchStrings.button}</span>
        <kbd>{mac ? '⌘ K' : searchStrings.shortcut}</kbd>
      </button>
      {loaded && (
        <Suspense fallback={null}>
          <PanelSearchDialog key={session} open={open} onClose={hide} />
        </Suspense>
      )}
    </>
  )
}
