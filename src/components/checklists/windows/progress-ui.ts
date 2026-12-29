// Por dónde vas en cada ventana de /checklists, del progreso del navegador (ta-web:progress), con el
// mismo motor que la página de la checklist (src/lib/checklists/poster-progress.ts). La isla carga
// este módulo con import() solo cuando hay progreso guardado, y este pide entonces lo que necesita
// el motor de cada checklist (GET /api/checklists/poster-progress), una sola vez. Se vuelve a pintar
// cuando el progreso cambia, aquí o en otra pestaña, y al volver con atrás desde la caché del
// navegador (follow.ts).
import type { PosterProgressModel } from '@/lib/checklists/poster-progress'
import { lastTouched, posterProgress } from '@/lib/checklists/poster-progress'
import { POSTER_PROGRESS_URL } from '@/lib/checklists/poster-progress-url'
import { onProgressChange } from '@/lib/checklists/progress/follow'
import { sharedUntil } from '@/lib/checklists/progress/shared-until'
import { readProgress, type ProgressStorage } from '@/lib/checklists/progress/store'

import { progressStrings as s } from './progress-strings'

/** Las tres líneas de una ventana a medias: por dónde va, el porcentaje y adónde lleva. */
function lines(
  model: PosterProgressModel,
  { pct, next, souls = 0 }: ReturnType<typeof posterProgress>,
) {
  const all = model.kind === 'souls' ? model.souls.length : 0
  if (pct === 100) return [s.finished, s.goAgain]
  if (model.kind === 'souls') return [s.souls(souls, all), s.goSouls]
  // Con todos los pasos marcados y algo pendiente dentro de uno, el porcentaje basta.
  return next ? [s.step(next, model.labels?.[next - 1]), s.goStep(next)] : ['', s.goAgain]
}

/** Pinta cada ventana; sin nada hecho, la deja como al empezar. */
export function paintProgress(
  root: ParentNode,
  models: PosterProgressModel[],
  storage: ProgressStorage,
): void {
  const progress = readProgress(storage)
  const until = sharedUntil()
  for (const model of models) {
    const window = root.querySelector<HTMLElement>(`[data-window="${model.slug}"]`)
    const going = window?.querySelector<HTMLElement>('[data-poster-progress]')
    if (!window || !going) continue
    const found = posterProgress(progress, model, until)
    const { pct } = found
    const short = window.querySelector<HTMLElement>('[data-short-pct]')
    going.hidden = !pct
    if (short) short.hidden = !pct
    if (!pct) {
      delete window.dataset.going
      continue
    }
    window.dataset.going = pct === 100 ? 'done' : 'doing'
    const [at, go] = lines(model, found)
    const put = (selector: string, text: string) => {
      const node = going.querySelector(selector)
      if (node) node.textContent = text
    }
    put('[data-at]', at)
    put('[data-poster-pct]', s.pct(pct))
    put('[data-go]', go)
    if (short) short.textContent = s.pct(pct)
    going.style.setProperty('--ratio', String(pct / 100))
  }
}

/** Lo que pide el motor de cada checklist Publicada; vacío si no llega. */
export async function fetchPosterModels(): Promise<PosterProgressModel[]> {
  const response = await fetch(POSTER_PROGRESS_URL)
  return response.ok ? ((await response.json()) as PosterProgressModel[]) : []
}

/** La ventana de la última checklist que marcaste, o ninguna. */
export function lastWindow(root: ParentNode, storage: ProgressStorage): string | undefined {
  const last = lastTouched(readProgress(storage))
  return last === null
    ? undefined
    : root.querySelector<HTMLElement>(`[data-checklist="${last}"]`)?.dataset.window
}

export interface ProgressEnv {
  storage: ProgressStorage
  loadModels: () => Promise<PosterProgressModel[]>
}

/** Pinta el progreso y lo repinta con cada cambio; devuelve con qué pararlo. */
export function startProgress(root: ParentNode, env: ProgressEnv): () => void {
  let stopped = false
  const models = env.loadModels().catch((error: unknown) => {
    console.error(error)
    return [] as PosterProgressModel[]
  })
  const paint = () => {
    void models.then((list) => {
      if (!stopped) paintProgress(root, list, env.storage)
    })
  }
  const stopFollowing = onProgressChange(paint)
  // Con Premium cuentan juntas: lo dice /api/me, a veces con las ventanas ya pintadas.
  const premiumWatch = new MutationObserver(paint)
  premiumWatch.observe(document.documentElement, { attributeFilter: ['data-premium'] })
  paint()
  return () => {
    stopped = true
    stopFollowing()
    premiumWatch.disconnect()
  }
}
