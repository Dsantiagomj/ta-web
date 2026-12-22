import type { MemberCodeEmailKind, MemberLinkEmailKind } from './email'

// Las plantillas de los correos de miembros (AUTH-8). Texto plano y un HTML mínimo con estilos
// en línea: los clientes de correo no cargan hojas de estilo. Sin imágenes ni enlaces de
// seguimiento; el único enlace es el de un solo uso que pide Better Auth. Los correos de código
// (SA-03) no llevan enlace: el código se escribe en la página que lo pidió.

export interface RenderedEmail {
  subject: string
  text: string
  html: string
}

interface Copy {
  subject: string
  intro: string
  action: string
  outro: string
}

/**
 * El correo al buzón de ahora cuando alguien con sesión pide cambiar el correo de la cuenta:
 * sin abrir este enlace no sale nada al correo nuevo. Dice a cuál se quiere mudar, para que su
 * dueño vea si no es lo que pidió.
 */
const CONFIRM_CHANGE: Copy = {
  subject: 'Confirma el cambio de correo en Torrente Arcano',
  intro: 'Alguien pidió cambiar el correo de tu cuenta. Si fuiste tú, confirma el cambio.',
  action: 'Confirmar el cambio de correo',
  outro:
    'Si no lo pediste tú, ignora este mensaje: tu cuenta sigue con este correo. Si crees que alguien más entró a tu cuenta, cambia tu contraseña.',
}

const COPY: Record<MemberLinkEmailKind, Copy> = {
  'change-email-confirm': CONFIRM_CHANGE,
  verification: {
    subject: 'Confirma tu correo en Torrente Arcano',
    intro: 'Gracias por crear tu cuenta. Para empezar a usarla, confirma que este correo es tuyo.',
    action: 'Confirmar mi correo',
    outro: 'Si no creaste una cuenta en Torrente Arcano, ignora este mensaje.',
  },
  reset: {
    subject: 'Elige una nueva contraseña en Torrente Arcano',
    intro: 'Pediste cambiar la contraseña de tu cuenta. Abre el enlace para elegir una nueva.',
    action: 'Elegir una nueva contraseña',
    outro:
      'Si no lo pediste tú, ignora este mensaje: tu contraseña sigue igual. Al cambiarla se cierran todas tus sesiones.',
  },
  'change-email': {
    subject: 'Confirma tu nuevo correo en Torrente Arcano',
    intro: 'Pediste usar esta dirección en tu cuenta. Confírmala para terminar el cambio.',
    action: 'Confirmar mi nuevo correo',
    outro: 'Si no lo pediste tú, ignora este mensaje: tu cuenta sigue con el correo de antes.',
  },
}

interface CodeCopy {
  subject: string
  intro: string
  outro: string
}

const CODE_OUTRO =
  'El código caduca en diez minutos y solo sirve una vez. Si no lo pediste tú, no lo compartas con nadie y cambia tu contraseña o cierra tus sesiones abiertas desde Privacidad.'

const CODE_COPY: Record<MemberCodeEmailKind, CodeCopy> = {
  'export-code': {
    subject: 'Tu código para descargar tus datos de Torrente Arcano',
    intro: 'Pediste descargar tus datos. Escribe este código en la página para continuar:',
    outro: CODE_OUTRO,
  },
  'delete-code': {
    subject: 'Tu código para eliminar tu cuenta de Torrente Arcano',
    intro: 'Pediste eliminar tu cuenta. Escribe este código en la página para confirmarlo:',
    outro: CODE_OUTRO,
  },
}

const SIGNATURE = 'Torrente Arcano · torrentearcano.com'
const NO_REPLY = 'Este correo se envía solo; no respondas a él.'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** El asunto, el texto y el HTML de un correo de miembro, con su enlace de un solo uso. */
export function renderMemberEmail(
  kind: MemberLinkEmailKind,
  url: string,
  { newEmail }: { newEmail?: string } = {},
): RenderedEmail {
  const copy = COPY[kind]
  // Solo el aviso del cambio de correo nombra la dirección nueva.
  const target = kind === 'change-email-confirm' && newEmail ? `Correo nuevo: ${newEmail}` : null
  const text = [
    copy.intro,
    ...(target ? ['', target] : []),
    '',
    `${copy.action}: ${url}`,
    '',
    copy.outro,
    '',
    '—',
    SIGNATURE,
    NO_REPLY,
  ].join('\n')
  const href = escapeHtml(url)
  const html = `<!doctype html>
<html lang="es">
<body style="margin:0;padding:24px;background:#f4f1ea;font-family:Georgia,'Times New Roman',serif;color:#2b2620;">
<div style="max-width:520px;margin:0 auto;background:#fffdf8;border:1px solid #e2dccf;border-radius:8px;padding:28px;">
<p style="margin:0 0 20px;font-size:16px;line-height:1.5;">${escapeHtml(copy.intro)}</p>
${target ? `<p style="margin:0 0 20px;font-size:16px;line-height:1.5;">${escapeHtml(target)}</p>\n` : ''}<p style="margin:0 0 20px;"><a href="${href}" style="display:inline-block;padding:12px 20px;background:#2b2620;color:#fffdf8;border-radius:6px;text-decoration:none;font-family:Arial,sans-serif;font-size:15px;">${escapeHtml(copy.action)}</a></p>
<p style="margin:0 0 20px;font-size:13px;line-height:1.5;color:#6b6257;">Si el botón no funciona, copia este enlace en tu navegador:<br><a href="${href}" style="color:#6b6257;word-break:break-all;">${href}</a></p>
<p style="margin:0 0 20px;font-size:14px;line-height:1.5;">${escapeHtml(copy.outro)}</p>
<p style="margin:0;font-size:12px;color:#8a8175;">${escapeHtml(SIGNATURE)}<br>${escapeHtml(NO_REPLY)}</p>
</div>
</body>
</html>`
  return { subject: copy.subject, text, html }
}

/** El asunto, el texto y el HTML de un correo con un código de un solo uso, sin enlaces. */
export function renderCodeEmail(kind: MemberCodeEmailKind, code: string): RenderedEmail {
  const copy = CODE_COPY[kind]
  const text = [copy.intro, '', code, '', copy.outro, '', '—', SIGNATURE, NO_REPLY].join('\n')
  const html = `<!doctype html>
<html lang="es">
<body style="margin:0;padding:24px;background:#f4f1ea;font-family:Georgia,'Times New Roman',serif;color:#2b2620;">
<div style="max-width:520px;margin:0 auto;background:#fffdf8;border:1px solid #e2dccf;border-radius:8px;padding:28px;">
<p style="margin:0 0 20px;font-size:16px;line-height:1.5;">${escapeHtml(copy.intro)}</p>
<p style="margin:0 0 20px;font-family:'Courier New',monospace;font-size:28px;font-weight:bold;letter-spacing:6px;">${escapeHtml(code)}</p>
<p style="margin:0 0 20px;font-size:14px;line-height:1.5;">${escapeHtml(copy.outro)}</p>
<p style="margin:0;font-size:12px;color:#8a8175;">${escapeHtml(SIGNATURE)}<br>${escapeHtml(NO_REPLY)}</p>
</div>
</body>
</html>`
  return { subject: copy.subject, text, html }
}
