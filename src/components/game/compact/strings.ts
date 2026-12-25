// Los textos del modo compacto (DESIGN.md, Compact mode). Viven aparte de gameStrings porque
// las islas de la guía completa (PageEnhancements, CommentsIsland) importan gameStrings y lo
// llevan entero en su JavaScript: estos solo los usan el servidor y la isla de /compacto.
export const compactStrings = {
  /** El selector de vista bajo el título de una guía de misión. */
  views: {
    label: 'Vista de la guía',
    full: 'Guía completa',
    compact: 'Modo compacto',
    premium: 'Premium',
  },
  /** Las capturas plegadas del modo compacto: «Ver capturas 3». */
  shots: {
    open: 'Ver capturas',
    close: 'Ocultar capturas',
    openAll: 'Abrir todas las capturas',
    closeAll: 'Plegar todas las capturas',
  },
  metaTitle: (title: string) => `${title} · Modo compacto`,
} as const
