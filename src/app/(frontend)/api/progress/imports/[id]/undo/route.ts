// POST /api/progress/imports/[id]/undo (UX-02): «Deshacer la importación». Todo el trabajo está
// en `progress-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleImportUndoPost } from '@/lib/members/progress-http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export const POST = async (request: Request, { params }: Context): Promise<Response> =>
  handleImportUndoPost(request, (await params).id)
