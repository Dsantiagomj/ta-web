/**
 * «Castillo de Arena · Nv. 20»: lo que hay, separado por puntos. El punto va pegado a lo de antes:
 * al partir la línea queda al final, nunca al principio de la siguiente.
 */
export const dots = (parts: readonly (string | null | undefined | false | 0)[]): string =>
  parts.filter(Boolean).join('\u00a0· ')
