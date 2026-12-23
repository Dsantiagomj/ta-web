// Las direcciones de un paso suelto de una checklist, sin más dependencias: las importa la isla
// de la página, así que no puede arrastrar nada.

/** El parámetro con el que la vista previa pide el borrador (lo valida la sesión del panel). */
export const PREVIEW_PARAM = 'vista-previa'

const versionQuery = (stamp: string, preview: boolean) =>
  `?v=${stamp}${preview ? `&${PREVIEW_PARAM}=1` : ''}`

/**
 * El trozo de HTML de un paso, que la isla pide al abrirlo. Va por el ID del paso, que no cambia
 * al reordenar la lista, y con `stamp`, la versión del contenido que pintó la página: una copia
 * guardada de otra versión tiene otra dirección. En la vista previa pide el borrador.
 */
export const checklistStepUrl = ({
  slug,
  stepId,
  stamp,
  preview = false,
}: {
  slug: string
  stepId: string
  stamp: string
  preview?: boolean
}) => `/api/pasos/${slug}/${encodeURIComponent(stepId)}${versionQuery(stamp, preview)}`

/** El trozo de HTML de Objetos, que la isla pide al abrir su pestaña; con el mismo `stamp`. */
export const checklistTotalsUrl = ({
  slug,
  stamp,
  preview = false,
}: {
  slug: string
  stamp: string
  preview?: boolean
}) => `/api/objetos/${slug}${versionQuery(stamp, preview)}`

/**
 * El evento con el que otra isla (la ventana «Encima del juego») pide un paso sin abrirlo:
 * `detail` es su número. Mientras no está, su fila lleva `data-ck-load`: `loading`, `error` o, si la
 * checklist cambió con la página abierta y hay que recargarla, `stale`.
 */
export const STEP_REQUEST = 'ta:checklist-step'

/** La página de un paso, a la que lleva la lista sin JavaScript. */
export const stepPagePath = (slug: string, n: number) => `/${slug}/paso/${n}`

/**
 * El orden de los pasos en pocas letras: con otro, los números de paso que trae Objetos ya no son
 * los de la página. Lo calculan el servidor y la isla, así que no usa node:crypto (stamp.ts).
 */
export function stepOrder(stepIds: string[]): string {
  let hash = 0
  for (const char of stepIds.join()) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0
  return hash.toString(36)
}

/** La página de Objetos, a la que lleva su parte sin JavaScript. */
export const totalsPagePath = (slug: string) => `/${slug}/objetos`

/** El número de un paso tal como lo escribe stepPagePath, o null. */
export const stepNumber = (value: string): number | null =>
  /^[1-9]\d{0,3}$/.test(value) ? Number(value) : null

/** Si la petición pide la vista previa (?vista-previa=1). */
export function wantsPreview(url: string | undefined): boolean {
  if (!url) return false
  try {
    return new URL(url, 'http://localhost').searchParams.get(PREVIEW_PARAM) === '1'
  } catch {
    return false
  }
}
