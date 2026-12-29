// GET /api/almanax/anio: los días del buscador de bonus de /almanax (src/lib/almanax/http.ts).
import { handleAlmanaxYear } from '@/lib/almanax/http'

export const dynamic = 'force-dynamic'

export const GET = (): Promise<Response> => handleAlmanaxYear()
