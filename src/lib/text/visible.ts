// Si un texto que escribe un miembro enseña algo. Sin dependencias: lo usan el servidor y las islas.

// Lo que no se ve: espacios, caracteres de formato (ancho cero, uniones), los que Unicode manda no
// pintar (los rellenos del hangul, los selectores de variante) y el braille sin puntos.
const VISIBLE = /[^\p{Cf}\p{Default_Ignorable_Code_Point}\u2800\s]/u

/** Dentro de un texto valen (la unión de un emoji compuesto); un texto hecho solo de ellos, no. */
export const hasVisibleText = (text: string): boolean => VISIBLE.test(text)
