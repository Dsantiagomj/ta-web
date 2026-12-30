'use client'

import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { readCharacters } from '@/lib/checklists/progress/character'

import { guideUrl, trailOf, useGuideStack, type OpenedGuide } from './guide-stack'
import type { OverlayKind } from './open-window'
import { OverlayWindow } from './OverlayWindow'
import { loadQuestGuide, savedStep, saveStep } from './read-guide'
import { overlayStrings as s } from './strings'

/** El personaje con el que se juega ahora; vacío sin personajes. */
const playing = () => readCharacters(safeStorage)?.active ?? ''

const detourIO = {
  load: (slug: string) => loadQuestGuide(guideUrl(slug)),
  saved: (slug: string, total: number) => savedStep(localStore, slug, playing(), total),
  save: (slug: string, step: number) => saveStep(localStore, slug, playing(), step),
}

/**
 * Las guías buscadas encima de la ventana de la checklist o de la de un Dofus (encima-buscar): la
 * ventana de una guía, con «Volver a …» arriba. Lo de debajo se queda donde estaba; «Anterior» en
 * el primer paso de la primera también vuelve a ello.
 */
export function useDetour(
  win: Window,
  kind: OverlayKind,
  { hint, returnTo }: { hint: string; returnTo: string },
) {
  const stack = useGuideStack(detourIO)
  const { place, shown, step } = stack
  const close = () => stack.reset(null)
  const onOpen = (guide: OpenedGuide) =>
    stack.open(guide, { failed: s.openFailed, noSteps: s.noSteps })
  const search = {
    current: shown?.slug ?? '',
    trail: trailOf(place),
    hint,
    onOpen,
  }
  const layer = shown && (
    <OverlayWindow
      win={win}
      kind={kind}
      key={shown.slug}
      title={shown.title}
      guide={shown.guide}
      step={step}
      own={false}
      first={false}
      onGo={(to) => (to < 0 && !stack.back() ? close() : stack.go(to))}
      onNext={() => {
        const next = shown.guide.next
        if (!next) return Promise.resolve(s.nextFailed)
        return stack.open(next, { failed: s.nextFailed, noSteps: s.nextNoSteps })
      }}
      search={search}
      returnTo={{ label: returnTo, onReturn: close }}
    />
  )
  return { search, layer }
}
