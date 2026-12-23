// Textos del esqueleto de carga. Van aparte de `strings.ts` porque el esqueleto entra en islas de
// cliente (las pestañas de /cuenta): si importara `uiStrings`, Turbopack mandaría ese módulo
// entero con la isla de las páginas de guía, que van al límite de 155 KB de script.

export const skeletonStrings = {
  /** Lo que anuncia el esqueleto de una página que carga. */
  loading: 'Cargando…',
} as const
