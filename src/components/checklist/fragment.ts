// Un trozo de HTML del servidor que la página no lleva (un paso, Objetos): lo pide, con un tope de
// espera, y lo da aparte de la página, listo para colocar.

/** Lo que se espera antes de darlo por fallido. */
const TIMEOUT_MS = 15_000

export async function fetchFragment(
  url: string,
  controller: AbortController,
): Promise<DocumentFragment> {
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new Error(`${url} respondió ${response.status}`)
    const template = document.createElement('template')
    template.innerHTML = await response.text()
    return template.content
  } finally {
    clearTimeout(timer)
  }
}
