// Las direcciones de un paso suelto de una checklist, sin más dependencias: las importa la isla
// de la página, así que no puede arrastrar nada.

/** El parámetro con el que la vista previa pide el borrador (lo valida la sesión del panel). */
export const PREVIEW_PARAM = 'vista-previa'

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
}) =>
  `/api/pasos/${slug}/${encodeURIComponent(stepId)}?v=${stamp}${preview ? `&${PREVIEW_PARAM}=1` : ''}`

/**
 * El evento con el que otra isla (la ventana «Encima del juego») pide un paso sin abrirlo:
 * `detail` es su número. Mientras llega, su fila lleva `data-ck-load`: `loading` o `error`.
 */
export const STEP_REQUEST = 'ta:checklist-step'

/** La página de un paso, a la que lleva la lista sin JavaScript. */
export const stepPagePath = (slug: string, n: number) => `/${slug}/paso/${n}`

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
