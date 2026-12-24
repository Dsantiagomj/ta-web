/**
 * Llama a `run` una vez, cuando la página tenga algo que case con `selector`: ya, o cuando lo traiga
 * la navegación del cliente. Devuelve cómo dejar de esperar.
 */
export function whenFound(selector: string, run: () => void): () => void {
  if (document.querySelector(selector)) {
    run()
    return () => {}
  }
  const found = (node: Node) =>
    node instanceof Element && (node.matches(selector) || node.querySelector(selector) !== null)
  const watch = new MutationObserver((records) => {
    if (!records.some((record) => [...record.addedNodes].some(found))) return
    watch.disconnect()
    run()
  })
  watch.observe(document.body, { childList: true, subtree: true })
  return () => watch.disconnect()
}
