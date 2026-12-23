// El título y la descripción de una página para los buscadores. Código puro.

export interface SeoTexts {
  title: string
  description: string
}

/**
 * Lo que Torre escribió en el SEO de la página y, en cada campo que dejó en blanco, lo que se
 * escribe solo.
 */
export function seoOf({
  override,
  fallbackTitle,
  fallbackDescription,
}: {
  override: { metaTitle?: string | null; metaDescription?: string | null } | null | undefined
  fallbackTitle: string
  fallbackDescription: string
}): SeoTexts {
  return {
    title: override?.metaTitle?.trim() || fallbackTitle,
    description: override?.metaDescription?.trim() || fallbackDescription,
  }
}
