/**
 * Corre el script del modo si el navegador no lo hizo. Cuando una página lanza un error o su 404,
 * Next manda un HTML casi vacío y React pinta el layout en el navegador; un <script> pintado así no
 * corre, y la página salía en Amakna oscuro para todos. `data-js` es la marca de que ya corrió.
 */
export function runModeScript(): void {
  if (document.documentElement.hasAttribute('data-js')) return
  const inert = document.querySelector('script[data-mode-script]')
  if (!inert) return
  const script = document.createElement('script')
  script.textContent = inert.textContent
  document.head.append(script)
  script.remove()
}
