import { lazyPart } from './lazy-part'
import { boardStrings as s } from './strings'

/** Lo que dice una parte mientras baja, y si no baja. */
export const waitTexts = (loading: string) => ({
  loading,
  failed: s.report.unopened,
  retry: s.retry,
})

export const Thread = lazyPart(
  () => import('./Thread').then((module) => module.Thread),
  waitTexts(s.thread.loading),
)
