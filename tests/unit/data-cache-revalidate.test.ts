import { expect, it } from 'vitest'

import { DATA_CACHE_REVALIDATE } from '@/lib/site/data-cache'

// Las páginas se regeneran cada día (static-pages.test.ts), y lo leído de Postgres
// también dura un día: regenerar una página solo lee la caché de datos, y Neon puede dormir.
// Que todas las lecturas duren eso lo comprueba cache-keys.test.ts.
it('la caché de datos dura un día', () => {
  expect(DATA_CACHE_REVALIDATE).toBe(86400)
})
