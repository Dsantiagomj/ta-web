import { useEffect, useEffectEvent, useState } from 'react'

/** Lo que se pega con Ctrl V o se suelta en cualquier parte de la página. Dice si hay algo encima. */
export function useDroppedImages(add: (files: Iterable<File>) => void): boolean {
  const [dropping, setDropping] = useState(false)
  const received = useEffectEvent(add)

  // El portapapeles y el arrastre son del navegador: llegan a `window`, no a un componente.
  useEffect(() => {
    const stop = new AbortController()
    const { signal } = stop
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false
    // Entrar en un hijo avisa antes que salir del padre: se cuentan.
    let depth = 0
    const settle = (next: number) => {
      depth = Math.max(0, next)
      setDropping(depth > 0)
    }
    window.addEventListener(
      'paste',
      (event) => {
        const files = [...(event.clipboardData?.files ?? [])]
        if (files.length === 0) return
        event.preventDefault()
        received(files)
      },
      { signal },
    )
    window.addEventListener('dragenter', (event) => hasFiles(event) && settle(depth + 1), {
      signal,
    })
    window.addEventListener('dragleave', (event) => hasFiles(event) && settle(depth - 1), {
      signal,
    })
    window.addEventListener('dragover', (event) => hasFiles(event) && event.preventDefault(), {
      signal,
    })
    window.addEventListener(
      'drop',
      (event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        settle(0)
        received([...(event.dataTransfer?.files ?? [])])
      },
      { signal },
    )
    return () => stop.abort()
  }, [])

  return dropping
}
