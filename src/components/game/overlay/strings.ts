// Los textos de «Encima del juego» (PREM-5, DESIGN.md, Game overlay). Aparte de gameStrings:
// solo los usa la isla de /compacto, y así no entran en el JavaScript de la guía ISR.
export const overlayStrings = {
  open: 'Encima del juego',
  openLabel: 'Abrir la guía en una ventana pequeña encima del juego',
  focus: 'Ir a la ventana encima del juego',
  blocked:
    'El navegador no dejó abrir la ventana. Permite las ventanas emergentes de este sitio y vuelve a probar.',
  windowTitle: (title: string) => `${title} · Encima del juego`,
  /** La marca del paso en el que está la ventana, sobre ese paso de la página. */
  here: 'En la ventana',
  step: (n: number, total: number) => `Paso ${n} de ${total}`,
  textSize: 'Cambiar el tamaño del texto',
  needs: 'Necesitarás',
  prev: 'Anterior',
  next: 'Siguiente',
  last: 'Último paso',
  keys: 'También con las flechas ← y → del teclado',
  shotsOpen: 'Ver capturas',
  shotsClose: 'Ocultar capturas',
  bigShot: 'Ver la captura grande',
  closeBig: 'Cerrar la captura',
  copied: (text: string) => `Copiado: ${text}`,
  copyFailed: (text: string) => `No se pudo copiar. Escribe: ${text}`,
  notOnTop:
    'En este navegador la ventana no se queda encima del juego: ponla al lado. En Chrome o Edge sí se queda encima.',
}
