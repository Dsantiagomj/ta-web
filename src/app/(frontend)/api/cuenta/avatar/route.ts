// /api/cuenta/avatar (S6): la imagen de cuenta del miembro. GET la sirve a su dueño, POST la
// sube y DELETE la quita. Todo el trabajo está en `avatar-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleAvatarDelete, handleAvatarGet, handleAvatarPost } from '@/lib/members/avatar-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleAvatarGet(request)
export const POST = (request: Request): Promise<Response> => handleAvatarPost(request)
export const DELETE = (request: Request): Promise<Response> => handleAvatarDelete(request)
