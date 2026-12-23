# Cookie policy: page copy

**Status: published on 2026-12-12. Advertising cookies added and published on 2026-12-14, when ads went live.** The published page before this change (last updated 18 Nov 2026) listed no member cookies. This version adds the member session cookies, the browser storage used by progress sync and sign-in, Turnstile, and Google and Discord sign-in. Checked against the code on 2026-12-12 (`src/lib/members/auth.ts`, `src/lib/progress-sync/`, `src/components/members/entrar/pending-email.ts`, `src/lib/site-copy/notice-key.ts`). Not legal advice.

**Approved by the owner on 2026-12-22, not published yet: the rows `ta-member`, `ta-premium` and `ta-device`.** The page text below already has them. Publish before or together with the release that adds the `ta-member` cookie, and set «Última actualización» to that day.

Target: the Payload page with slug `politica-de-cookies`. The controller's name stays as a placeholder here because the repository is public; the published page carries it. Everything below the horizontal rule is the page copy, in Spanish.

The site's own items need no consent: each is strictly necessary for a service the person asks for (signing in, syncing progress) or remembers a choice of the person. Advertising cookies do need it in the EEA, the UK and Switzerland. The consent banner there is Google's certified message (AdSense, Privacy & messaging), which Torre publishes in AdSense. The site adds no banner of its own, and with Auto ads Google shows the revocation link by itself (support.google.com/admanager/answer/10114217).

---

# Política de cookies

**Última actualización: 14 de diciembre de 2026**

En torrentearcano.com usamos cookies y almacenamiento del navegador para que el sitio funcione, para mantener la sesión de quien tiene cuenta y para recordar tus preferencias. El sitio se mantiene con publicidad: las redes de anuncios usan sus propias cookies, que en el Espacio Económico Europeo, el Reino Unido y Suiza solo se usan si lo aceptas en el mensaje de consentimiento de Google.

- **Responsable:** [NOMBRE DE TORRE] (Torrente Arcano).
- **Contacto:** torrentearcano@gmail.com.
- Más información en el [aviso legal](/aviso-legal) y en la [política de privacidad](/politica-de-privacidad).

## 1. Qué son las cookies

Las cookies son pequeños archivos de texto que un sitio guarda en tu navegador cuando lo visitas. El almacenamiento local del navegador (localStorage) y el de la pestaña (sessionStorage) son tecnologías parecidas: guardan datos en tu propio navegador, sin enviarlos al servidor en cada visita.

En este sitio sirven para:

- recordar tus preferencias de visualización;
- guardar en tu navegador el progreso de las checklists;
- mantener la sesión de quienes tienen cuenta y de quienes editan el sitio;
- mostrar anuncios, medirlos y, si lo aceptas, personalizarlos (cookies de las redes de publicidad).

## 2. Qué cookies usamos

### Cookies técnicas y de preferencias

Son propias, necesarias para que el sitio funcione o para recordar algo que elegiste, y no requieren consentimiento previo.

| Nombre | Para qué | Duración |
|---|---|---|
| ta-mode | Recuerda si elegiste el modo claro o el oscuro. Solo se crea cuando cambias el modo | 12 meses |
| ta-theme | Recuerda el tema de colores que elegiste. Solo se crea cuando cambias el tema | 12 meses |
| ta-session (con el prefijo __Secure- en https) | Mantiene tu sesión si tienes cuenta. Solo se crea al iniciar sesión y no es accesible desde scripts | 30 días, que se renuevan con el uso |
| ta-session-data | Copia breve de tu sesión, para no consultar la base de datos en cada página. Solo se crea al iniciar sesión | 5 minutos |
| ta-last-method | Recuerda si entraste con tu correo, con Google o con Discord, para señalar ese botón la próxima vez. No te identifica | 12 meses |
| ta-member | Indica si puede haber una sesión abierta en este navegador, para no consultar tu cuenta en cada página cuando no la hay. Solo guarda un 1 o un 0, no te identifica y no da acceso a tu cuenta. Solo se crea si has iniciado sesión alguna vez en este navegador | 12 meses, que se renuevan con el uso. Sin sesión abierta, se borra o guarda un 0 durante 1 día |
| ta-premium | Indica que tienes Premium, para pintar tu tema desde el primer momento. Solo guarda un 1. Solo se crea si tienes Premium | 12 meses, que se renuevan con el uso. Se borra en la primera página que abres sin sesión o sin Premium |
| ta-device | Identifica este navegador con un código al azar, para limitar cuántas cuentas se crean desde él y detectar abusos. Se crea al registrarte, al iniciar sesión o al empezar a entrar con Google o Discord. No es accesible desde scripts | 400 días. No se borra al cerrar sesión ni al borrar la cuenta; puedes borrarla desde tu navegador |
| payload-token | Mantiene la sesión de quienes editan el sitio en el panel de administración. Los visitantes no la reciben | 2 horas |
| __prerender_bypass | Permite a quienes editan el sitio ver la vista previa de los borradores. Los visitantes no la reciben | Sesión |

### Almacenamiento del navegador

Estos datos se guardan en tu navegador. Si no tienes cuenta, no se envían al servidor. Si tienes cuenta, tu progreso se sincroniza con ella, como explica la [política de privacidad](/politica-de-privacidad).

| Nombre | Para qué | Duración |
|---|---|---|
| ta-mode y ta-theme | Copia de tus preferencias de modo y tema, para recuperarlas si se borran las cookies | Hasta que las borres |
| ta-web:progress | Guarda el progreso que marcas en las checklists | Hasta que lo borres |
| ta-web:backup-at | Recuerda la fecha de la última copia de seguridad de tu progreso que descargaste | Hasta que lo borres |
| ta-web:notice-closed | Recuerda el aviso de la portada que cerraste, para no volver a mostrarlo | Hasta que lo borres |
| ta-web:progress-queue y ta-web:progress-sync | Solo con la sesión iniciada. Guardan los cambios de progreso que aún no llegaron al servidor, para no perderlos sin conexión | Hasta que se envían o los borras |
| ta-web:entrar-correo (almacenamiento de la pestaña) | Recuerda a qué correo enviamos el enlace de verificación, para mostrarlo en la pantalla de espera | Hasta que cierras la pestaña |

Si usaste las checklists anteriores en este mismo navegador, la página lee el progreso que guardaron para incorporarlo, sin modificarlo ni enviarlo a ningún servidor.

Borrar el almacenamiento del sitio elimina el progreso de las checklists que no esté en una cuenta. Para conservarlo, puedes descargar antes una copia de seguridad desde la propia checklist.

### Cookies de publicidad

Son de terceros: las ponen las redes de publicidad, no el sitio. Si tienes Premium no cargamos ninguna red de publicidad, y tampoco las cargamos en las páginas de entrar y de tu cuenta.

| Red | Cookies | Para qué | Duración |
|---|---|---|---|
| Google AdSense | __gads, __gpi, __eoi, y las del dominio doubleclick.net | Mostrar anuncios, medirlos, limitar cuántas veces ves el mismo y, si lo aceptas, personalizarlos | Hasta 13 meses |
| Mensaje de consentimiento de Google | FCCDCF y FCNEC | FCCDCF guarda lo que respondiste, para no volver a preguntártelo; FCNEC mide cómo funciona el mensaje | 13 meses y 1 año |
| Seedtag (a través de flower-ads) | Las que indica su política | Mostrar y medir anuncios | Según su política |

En el Espacio Económico Europeo, el Reino Unido y Suiza, el mensaje de Google te pregunta antes de usar estas cookies, y Seedtag no se carga hasta que respondes. Fuera de esas regiones, las redes aplican sus propias reglas.

### Contenido de terceros

Al cargar las páginas, el sitio carga los scripts de las redes de publicidad descritos arriba. Ningún otro tercero instala cookies hasta que tú lo pides.

Los vídeos de YouTube se muestran con una imagen propia del sitio. Solo cuando pulsas para reproducir un vídeo se carga el reproductor de YouTube, desde el dominio youtube-nocookie.com (modo de privacidad mejorada). A partir de ese momento, Google puede usar cookies o tecnologías parecidas conforme a su propia política.

Al registrarte o pedir un cambio de clave, Cloudflare Turnstile comprueba que no eres un robot y puede usar sus propios mecanismos técnicos para ello. Si eliges entrar con Google o con Discord, ese servicio aplica sus propias cookies en su página, conforme a su política.

### Analítica sin cookies

Para saber qué páginas se visitan y cuántos registros se completan, el sitio usa Umami, una herramienta de analítica instalada y gestionada por nosotros. No usa cookies ni almacenamiento del navegador y no se comparte con terceros. Más información en la [política de privacidad](/politica-de-privacidad).

## 3. Cómo gestionar las cookies

Las cookies propias del sitio son técnicas y de preferencias, y no necesitan consentimiento. Para las de publicidad:

- Si visitas desde el Espacio Económico Europeo, el Reino Unido o Suiza, el mensaje de Google te deja aceptarlas, rechazarlas o elegir para qué. Puedes cambiar tu elección cuando quieras desde el enlace de configuración de privacidad que Google muestra en la página.
- Puedes desactivar los anuncios personalizados de Google en su [configuración de anuncios](https://adssettings.google.com).

También puedes borrar las cookies y el almacenamiento del navegador cuando quieras desde tu navegador:

- [Google Chrome](https://support.google.com/chrome/answer/95647)
- [Mozilla Firefox](https://support.mozilla.org/es/kb/Borrar%20cookies)
- [Safari](https://support.apple.com/es-es/guide/safari/sfri11471/mac)
- [Microsoft Edge](https://support.microsoft.com/es-es/microsoft-edge)

Si borras las cookies, tu sesión se cierra y tendrás que volver a entrar.

## 4. Transferencias internacionales de datos

Las redes de publicidad, YouTube (si reproduces un vídeo), Google o Discord (si entras con ellos) y Turnstile (si completas su desafío) pueden tratar datos en servidores situados fuera del Espacio Económico Europeo, incluido Estados Unidos. Esas transferencias se hacen conforme a los mecanismos que reconoce el Reglamento General de Protección de Datos (RGPD), como las cláusulas contractuales tipo, las decisiones de adecuación u otras garantías aplicables.

## 5. Terceros que reciben datos

- **Google LLC.** Publicidad (AdSense) y su mensaje de consentimiento, reproductor de YouTube (solo al pulsar para reproducir un vídeo) e inicio de sesión con Google (solo si lo eliges). [Política de privacidad](https://policies.google.com/privacy), [política de cookies](https://policies.google.com/technologies/cookies) y [cómo usa Google los datos de los sitios que usan sus servicios](https://policies.google.com/technologies/partner-sites).
- **flower-ads.** Gestiona la publicidad de Seedtag en el sitio. [Política de privacidad](https://flower-ads.com/privacy-policy/).
- **Seedtag.** Publicidad. [Política de privacidad](https://www.seedtag.com/privacy).
- **Discord Inc.** Inicio de sesión con Discord (solo si lo eliges). [Política de privacidad](https://discord.com/privacy).
- **Cloudflare, Inc.** Turnstile, en el registro y en el cambio de clave. [Política de privacidad](https://www.cloudflare.com/privacypolicy/).

Los proveedores de alojamiento e infraestructura del sitio se detallan en la [política de privacidad](/politica-de-privacidad).

## 6. Tus derechos

Según el RGPD, puedes acceder a tus datos personales, pedir que se corrijan o se borren, oponerte a su tratamiento, pedir que se limite, pedir su portabilidad, retirar tu consentimiento cuando quieras y reclamar ante la autoridad de protección de datos. Para ejercer cualquiera de estos derechos, escríbenos a torrentearcano@gmail.com.
