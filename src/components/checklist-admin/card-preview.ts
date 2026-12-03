// El encuadre del PNJ en la tarjeta del índice /checklists, para la vista previa del panel.
// Sin React. Las mismas variables que pinta ChecklistsIndex.tsx (--npc-h, --npc-r, --npc-t): el
// alto, lo que se sale por la derecha y la distancia desde arriba, en % de la tarjeta; vacío,
// lo de siempre (checklists-index.css).
import { checklistStrings } from '@/lib/checklists/strings'

const sliders = checklistStrings.panel.npcSliders

export type NpcFit = { npcHeight?: unknown; npcRight?: unknown; npcTop?: unknown }

const percent = (value: unknown, fallback: number) =>
  `${typeof value === 'number' && Number.isFinite(value) ? value : fallback}%`

/**
 * Las variables del PNJ en la vista previa: lo guardado o, vacío, lo de siempre. Solo datos;
 * _panel-checklist.scss las pasa a alto, derecha y arriba, como checklists-index.css.
 */
export function cardNpcStyle(fit: NpcFit): Record<'--npc-h' | '--npc-r' | '--npc-t', string> {
  return {
    '--npc-h': percent(fit.npcHeight, sliders.npcHeight.fallback),
    '--npc-r': percent(fit.npcRight, sliders.npcRight.fallback),
    '--npc-t': percent(fit.npcTop, sliders.npcTop.fallback),
  }
}

const media = new Map<string, Promise<string | null>>()

/**
 * La dirección de una imagen de Media por su id, para la vista previa. Se pide una vez por id y
 * se recuerda: mover un deslizador no vuelve a pedirla. Un fallo no se recuerda.
 */
export function fetchMediaUrl(apiUrl: string, id: number): Promise<string | null> {
  const key = `${apiUrl} ${id}`
  const known = media.get(key)
  if (known) return known
  const request = (async () => {
    try {
      const response = await fetch(`${apiUrl}/media/${id}?depth=0`, { credentials: 'include' })
      if (!response.ok) return null
      const doc = (await response.json()) as { url?: unknown }
      return typeof doc.url === 'string' ? doc.url : null
    } catch {
      return null
    }
  })().then((url) => {
    if (!url) media.delete(key)
    return url
  })
  media.set(key, request)
  return request
}
