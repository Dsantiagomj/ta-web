import { typeMatches, type SoulsBy, type SoulsType } from '@/lib/checklists/souls-nav'

// Lo que la ventana del Ocre lee de la página (DESIGN.md, Game overlay, Ocre): las almas que pinta el
// servidor (SoulsParts.tsx) con lo que la isla (souls-ui.ts) les pone encima: si se tienen, el
// contador y la vista, el tipo y «Ocultar las que tengo» elegidos. La ventana no guarda nada: pulsa
// los controles de la página y vuelve a leer.

export interface OverlaySoul {
  id: number
  name: string
  /** «mazmorra o zona · Nv. N», como la tarjeta de la página. */
  meta: string
  level: number | null
  image: string
  type: string
  stage: string
  region: string
  search: string
  owned: boolean
  /** Las piedras del contador de la página; null si la página no deja contar. */
  count: number | null
}

export interface SoulsPlace {
  key: string
  label: string
  /** Una etapa, un grupo sin nombre; una región, sus mazmorras y subzonas. */
  groups: { label: string | null; souls: number[] }[]
}

export interface SoulsPage {
  /** La isla ya arrancó: sus casillas se pueden pulsar. */
  ready: boolean
  by: SoulsBy
  type: SoulsType
  hide: boolean
  /** La etapa y la región que se ven en la página. */
  at: Record<SoulsBy, string | null>
  souls: Map<number, OverlaySoul>
  stages: SoulsPlace[]
  /** Null mientras la página no tiene la vista por región (es de Premium y se pide al elegirla). */
  regions: SoulsPlace[] | null
}

const $$ = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => [
  ...root.querySelectorAll<T>(selector),
]

const ids = (root: ParentNode) => $$(root, '.sl-soul').map((row) => Number(row.dataset.soul))

function readPlaces(view: Element): SoulsPlace[] {
  return $$(view, '[data-sl-panel]').map((panel) => {
    const subs = $$(panel, '[data-sl-sub]')
    return {
      key: panel.dataset.slPanel ?? '',
      label: panel.querySelector('.sl-ph__t')?.textContent?.trim() ?? '',
      groups: subs.length
        ? subs.map((sub) => ({
            // El título de la subzona sin su cuenta («2/5»), que la ventana pone a su manera.
            label: sub.querySelector('.sl-sh')?.firstChild?.textContent?.trim() ?? null,
            souls: ids(sub),
          }))
        : [{ label: null, souls: ids(panel) }],
    }
  })
}

function readSoul(row: HTMLElement): OverlaySoul {
  const img = row.querySelector<HTMLImageElement>('.sl-soul__img img')
  const counter = row.querySelector('[data-sl-cnt="edit"] output')
  const level = row.dataset.level ? Number(row.dataset.level) : null
  return {
    id: Number(row.dataset.soul),
    name: row.querySelector('.sl-soul__n')?.textContent ?? '',
    meta: row.querySelector('.sl-soul__m')?.textContent ?? '',
    level,
    image: img?.currentSrc || img?.getAttribute('src') || '',
    type: row.dataset.type ?? '',
    stage: row.dataset.stage ?? '',
    region: row.dataset.region ?? '',
    search: row.dataset.search ?? '',
    owned: row.hasAttribute('data-owned'),
    count: counter ? Number(counter.textContent) || 1 : null,
  }
}

const BYS: readonly SoulsBy[] = ['stage', 'region']
const TYPES: readonly SoulsType[] = ['all', 'boss', 'archi']

export function readSouls(doc: Document): SoulsPage {
  const stage = doc.querySelector('[data-sl-view="stage"]')
  const region = doc.querySelector('[data-sl-view="region"]')
  const win = doc.querySelector<HTMLElement>('.sl-win')
  const rows = stage ? $$(stage, '.sl-soul') : []
  const box = rows[0]?.querySelector<HTMLInputElement>('[data-sl-own]')
  return {
    ready: Boolean(box && !box.disabled),
    by: BYS.find((by) => by === win?.dataset.slShown) ?? 'stage',
    type: TYPES.find((type) => type === win?.dataset.slFilter) ?? 'all',
    hide: Boolean(doc.querySelector<HTMLInputElement>('[data-sl-hide]')?.checked),
    at: { stage: win?.dataset.slAtStage || null, region: win?.dataset.slAtRegion || null },
    souls: new Map(rows.map((row) => [Number(row.dataset.soul), readSoul(row)])),
    stages: stage ? readPlaces(stage) : [],
    regions: region ? readPlaces(region) : null,
  }
}

/** Las etapas o regiones con almas del tipo elegido, cada una con solo esas, en su orden. */
export function placesOf(page: SoulsPage, by: SoulsBy): SoulsPlace[] {
  const all = (by === 'region' ? page.regions : page.stages) ?? []
  const ofType = (id: number) => typeMatches(page.type, page.souls.get(id)?.type)
  return all
    .map((place) => ({
      ...place,
      groups: place.groups
        .map((group) => ({ ...group, souls: group.souls.filter(ofType) }))
        .filter((group) => group.souls.length > 0),
    }))
    .filter((place) => place.groups.length > 0)
}

/** Las almas de un sitio, en su orden. */
export const soulsIn = (place: SoulsPlace) => place.groups.flatMap((group) => group.souls)

/** Si la página tiene todas las almas de la etapa o región, de cualquier tipo. */
export function complete(page: SoulsPage, by: SoulsBy, key: string): boolean {
  const place = ((by === 'region' ? page.regions : page.stages) ?? []).find(
    (one) => one.key === key,
  )
  const souls = place ? soulsIn(place) : []
  return souls.length > 0 && souls.every((id) => page.souls.get(id)?.owned)
}
