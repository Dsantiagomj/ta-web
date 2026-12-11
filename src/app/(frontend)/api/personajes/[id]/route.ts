// PATCH /api/personajes/[id] (PROG-9): renombra el personaje propio. Todo el trabajo está en
// `profiles-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleProfilePatch } from '@/lib/members/profiles-http'

export const dynamic = 'force-dynamic'

export const PATCH = async (
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> => handleProfilePatch(request, (await params).id)
