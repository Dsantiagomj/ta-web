# Cookie policy: changes for Torre

**Status: ready to publish.** Member accounts add cookies and browser storage that the published cookie policy (Payload page `politica-de-cookies`, last updated 18 Nov 2026) does not list. The page stays as it is; Torre makes the edits below in Payload and updates its date. Publish it together with the privacy policy and the terms. Checked against the code on 2026-12-12 (`src/lib/members/auth.ts`, `src/lib/progress-sync/`, `src/components/members/entrar/pending-email.ts`). Not legal advice.

No consent banner is needed after the change: every new item is strictly necessary for a service the member asks for (signing in, syncing progress), or remembers a choice of the member.

## Edits

### Introduction

In «En este sitio permiten», replace the line «mantener la sesión de quienes editan el sitio.» with:

> mantener la sesión de quienes tienen cuenta y de quienes editan el sitio.

### Section 2, «Cookies técnicas y de preferencias»

Add these three entries after `ta-theme`, in the same format as the others:

> **ta-session** (con el prefijo `__Secure-` en https) Proveedor: torrentearcano.com Finalidad: Mantiene la sesión de quienes tienen cuenta. Solo se crea al iniciar sesión; no es accesible desde scripts. Duración: 30 días, que se renuevan con el uso. Base legal: Necesaria para el servicio que pide el usuario.
>
> **ta-session-data** Proveedor: torrentearcano.com Finalidad: Copia breve de la sesión, para no consultar la base de datos en cada página. Solo se crea al iniciar sesión. Duración: 5 minutos. Base legal: Necesaria para el servicio que pide el usuario.
>
> **ta-last-method** Proveedor: torrentearcano.com Finalidad: Recuerda si el usuario entró con su correo, con Google o con Discord, para señalar ese botón la próxima vez. No lo identifica. Duración: 12 meses. Base legal: Interés legítimo.

### Section 2, «Almacenamiento local del navegador»

Replace the opening sentence «Estos datos se guardan solo en el navegador del usuario y no se envían al servidor.» with:

> Estos datos se guardan en el navegador del usuario. Sin cuenta, no se envían al servidor. Con cuenta, el progreso se sincroniza con la cuenta, como explica la Política de Privacidad.

Add these entries after `ta-web:backup-at`:

> **ta-web:notice-closed** Finalidad: Recuerda el aviso de la portada que el usuario cerró, para no volver a mostrarlo. Duración: Hasta que el usuario lo borre.
>
> **ta-web:progress-queue** y **ta-web:progress-sync** Finalidad: Solo con la sesión iniciada. Guardan los cambios de progreso que aún no llegaron al servidor, para no perderlos sin conexión. Duración: Hasta que se envían o el usuario los borra.
>
> **ta-web:entrar-correo** (almacenamiento de la pestaña, `sessionStorage`) Finalidad: Recuerda a qué correo se envió el enlace de verificación, para mostrarlo en la pantalla de espera. Duración: Hasta que se cierra la pestaña.

### Section 2, «Contenido de terceros»

Add after the YouTube paragraph:

> Al registrarse o pedir un cambio de clave, Cloudflare Turnstile comprueba que el usuario no es un robot y puede usar sus propios mecanismos técnicos para ello. Si el usuario elige entrar con Google o con Discord, ese servicio aplica sus propias cookies en su página, conforme a su política.

### Section 2, «Analítica sin cookies»

Replace «Para conocer qué páginas se visitan» with «Para conocer qué páginas se visitan y cuántos registros se completan». The rest stays.

### Section 5, «Terceros que reciben datos»

Under Google LLC, add «Inicio de sesión con Google (solo si el usuario lo elige)» to the services. Add after Google:

> **Discord Inc.** Servicio utilizado en este sitio: Inicio de sesión con Discord (solo si el usuario lo elige). Política de privacidad: https://discord.com/privacy
>
> **Cloudflare, Inc.** Servicio utilizado en este sitio: Turnstile, en el registro y en el cambio de clave. Política de privacidad: https://www.cloudflare.com/privacypolicy/

### Section 4, «Transferencias internacionales de datos»

Replace «Si el usuario reproduce un vídeo de YouTube, Google puede tratar datos» with:

> Si el usuario reproduce un vídeo de YouTube, entra con Google o con Discord, o completa el desafío de Turnstile, esos servicios pueden tratar datos

## Placeholders

None. The page already has its contact details.
