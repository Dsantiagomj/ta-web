// POST /api/apoyos/kofi: el webhook de Ko-fi. Todo el trabajo está en `kofi-http.ts`; la ruta solo
// lo enchufa. Sin `KOFI_WEBHOOK_TOKEN` responde 404.
import { handleKofiWebhook } from '@/lib/support/kofi-http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export const POST = (request: Request): Promise<Response> => handleKofiWebhook(request)
