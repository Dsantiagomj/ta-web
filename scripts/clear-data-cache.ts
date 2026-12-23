// Vacía la caché de datos y las páginas guardadas del build (src/lib/site/clear-data-cache.ts).
// Las E2E lo corren después de sembrar: una guía o una página guardada por una ejecución anterior
// (o restaurada por la caché de CI) no debe tapar la nueva.
import { clearDataCache } from '../src/lib/site/clear-data-cache.ts'

clearDataCache()
