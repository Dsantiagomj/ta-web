import { useEffect, type RefObject } from 'react'

export interface Pressed {
  /** Lo que se pulsó en el calendario del servidor mientras llegaba el que responde. */
  pressedRef: RefObject<Element | null>
}

/** Pulsa en el calendario que acaba de llegar (el DOM) lo que se pulsó en el del servidor. */
export function usePressAgain({ pressedRef }: Pressed): void {
  useEffect(() => {
    const label = pressedRef.current?.closest('button')?.getAttribute('aria-label')
    pressedRef.current = null
    if (!label) return
    const same = [...document.querySelectorAll<HTMLElement>('.ax-cal button')].find(
      (button) => button.getAttribute('aria-label') === label,
    )
    same?.focus()
    // Los de copiar ya respondían: otra pulsación copiaría dos veces.
    if (!same?.matches('.ax-copy')) same?.click()
  }, [pressedRef])
}
