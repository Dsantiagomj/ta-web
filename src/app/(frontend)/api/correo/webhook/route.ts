// POST /api/correo/webhook (OPS-4): el webhook de Resend para rebotes y quejas. Todo el trabajo está
// en `email-webhook.ts`; la ruta solo lo enchufa. Sin `RESEND_WEBHOOK_SECRET` responde 404.
import { handleCorreoWebhook } from '@/lib/members/email-webhook'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export const POST = (request: Request): Promise<Response> => handleCorreoWebhook(request)
