// /api/notas (PREM-12): las notas personales de los pasos de una guía. La guía se guarda una
// vez para todos (ISR); esto solo lo piden islas del cliente, con `fetch` y sin caché. Todo el
// trabajo está en `notes-http.ts`; la ruta solo lo enchufa. Apagada sin MEMBERS_ENABLED=1.
import { handleNotesGet, handleNotesPut } from '@/lib/members/notes-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleNotesGet(request)
export const PUT = (request: Request): Promise<Response> => handleNotesPut(request)
