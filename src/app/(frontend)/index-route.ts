import { notFound } from 'next/navigation'

// La portada y los tres índices (/checklists, /metalogros, /guias-dofus) son rutas de
// «captura opcional» ([[...inicio]], [[...ruta]]) por una sola razón: el build no tiene base de
// datos y todas las páginas pintan el menú con datos de ella. Una página sin parámetros se
// pinta en el build; una ruta con parámetros y generateStaticParams() { return [] } no se pinta
// ninguna vez en el build y la primera visita genera la suya y la guarda (ISR), como
// /[slug]. Sin ellos el build fallaría al no poder leer la base.

/** El parámetro de la ruta: ninguno en la dirección del índice; una dirección más larga es 404. */
export type IndexParams = Promise<Record<string, string[] | undefined>>

/** Un índice solo existe en su propia dirección: /checklists/otra-cosa es 404. */
export async function onlyIndex(params: IndexParams): Promise<void> {
  if (Object.values(await params).some((segments) => segments?.length)) notFound()
}

/** El build no pinta ningún índice: la primera visita lo genera (ver arriba). */
export function noStaticIndex() {
  return []
}
