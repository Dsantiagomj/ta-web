/**
 * Lo que se copia (coordenadas, nombres de objetos) sale del servidor como texto; aquí pasa a ser
 * un botón, con el nombre que empieza por el texto visible. PageEnhancements copia al pulsar, por
 * delegación: así también lo que llega después (un paso de una checklist).
 */
export function copyButtons(root: ParentNode) {
  for (const node of root.querySelectorAll<HTMLElement>('[data-copy]')) {
    node.setAttribute('role', 'button')
    node.tabIndex = 0
    if (node.dataset.copyLabel) node.setAttribute('aria-label', node.dataset.copyLabel)
  }
}
