// PUT y DELETE /api/guardadas/[id] (PREM-14): guarda la guía (Premium) o la quita de la lista.
// Todo el trabajo está en `src/lib/saved-guides/http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleSavedGuideDelete, handleSavedGuidePut } from '@/lib/saved-guides/http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export const PUT = async (request: Request, { params }: Context): Promise<Response> =>
  handleSavedGuidePut(request, (await params).id)
export const DELETE = async (request: Request, { params }: Context): Promise<Response> =>
  handleSavedGuideDelete(request, (await params).id)
