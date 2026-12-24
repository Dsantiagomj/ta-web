import { lazyPart } from '@/components/board/lazy-part'

import { tradeStrings as s } from './strings'

// Lo que se abre después de la lista, cada cosa en su trozo.
const texts = { loading: s.opening, failed: s.unopened, retry: s.retry }

export const OfferForm = lazyPart(
  () => import('./OfferForm').then((module) => module.OfferForm),
  texts,
)
export const Trade = lazyPart(() => import('./Trade').then((module) => module.Trade), texts)
