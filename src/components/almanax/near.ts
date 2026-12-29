/**
 * Llama a `act` cada vez que la caja entra en la pantalla, con el margen que se diga (el navegador);
 * devuelve cómo parar.
 */
export function whenNear(box: Element, margin: string, act: () => void): () => void {
  const watch = new IntersectionObserver(
    (entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) act()
    },
    { rootMargin: margin },
  )
  watch.observe(box)
  return () => watch.disconnect()
}
