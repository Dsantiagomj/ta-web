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
  /** La página del candado de /compacto/<slug> para quien no tiene Premium. */
  lock: {
    metaTitle: (title: string) => `${title} · Modo compacto`,
    title: 'El modo compacto es de Premium',
    body: 'Es la misma guía en menos espacio: la cabecera en unas líneas, los pasos numerados y seguidos, y las capturas a mano solo cuando las necesitas.',
    free: 'La guía completa sigue siendo gratis para todo el mundo.',
    seePremium: 'Ver Premium',
    seeFull: 'Ver la guía completa',
    signInBefore: '¿Ya tienes Premium? ',
    signIn: 'Entra con tu cuenta',
  },
} as const
