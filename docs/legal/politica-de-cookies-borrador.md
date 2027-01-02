# Cookie policy: page copy

**Status: published on 2026-12-12. Advertising cookies added and published on 2026-12-14, when ads went live.** The published page before this change (last updated 18 Nov 2026) listed no member cookies. This version adds the member session cookies, the browser storage used by progress sync and sign-in, Turnstile, and Google and Discord sign-in. Checked against the code on 2026-12-12 (`src/lib/members/auth.ts`, `src/lib/progress-sync/`, `src/components/members/entrar/pending-email.ts`, `src/lib/site-copy/notice.ts`). Not legal advice.

**Approved by the owner on 2026-12-22, published on 2026-12-23:** the rows `ta-member`, `ta-premium` and `ta-device`.

**Approved by the owner on 2026-12-23 (proposed on 2026-12-22), published that day:** the `better-auth.state` cookie and the browser storage the table did not list, checked key by key against the code. The planner's row says it is deleted on sign-out, because the same release saves the planner in the account. Whether `ta-device` needs consent is an open legal question for the gestor; this text takes no side.

**How it went live:** on 2026-12-23, with v1.26.0. The migration `20261223_120000_legal_texts` published everything above and dated the page that day. It does not run again: publish later changes in the panel, or with a new migration.

**Approved by the owner on 2026-12-23, published that day:** the three `ta-web:tablero-` keys of the notice board (C1). The migration `20261223_184500_legal_texts_board` published them that day with v1.27.0, and the board was turned on (`BOARD_ENABLED`) once the public page showed them. The migration does not run again.

**Approved by the owner on 2026-12-23:** the two `ta-web:tablero-intercambios-` keys of the soul trades (C2), and the drafts row, which now covers them. The migration `20261224_001500_legal_texts_trades` publishes it with the release that carries the soul trades. They are turned on (`TRADES_ENABLED`) only after the public page shows it. The migration does not run again.

**Approved by the owner on 2026-12-24:** the browser storage of the games (`ta-web:juegos`). The migration `20261224_181000_legal_texts_games` publishes it with the release that links the games from the menu. It does not run again.

**Approved by the owner on 2026-12-26:** the settings of «Encima del juego» (`ta-encima-ajustes`), in the row that already named its text size and step. The migration `20261226_194500_legal_texts_overlay_settings` publishes it with the release that carries the settings. It does not run again.

**Approved by the owner on 2026-12-26:** the settings of the checklists (`ta-web:checklist-settings`), a new row. The migration `20261227_000500_legal_texts_checklist_settings` publishes it with the release that carries the settings.

**Approved by the owner on 2026-12-27:** that row also says the step filter and «Ocultar las que tengo» of the Dofus Ocre write the key, and that it lasts until you delete it or sign out. The migration `20261227_013000_legal_texts_checklist_settings_row` publishes it in the same release, after the one above.

**Approved by the owner on 2026-12-28:** the list of offerings of the Almanax (`ta-web:almanax`), a new row. The migration `20261229_120000_legal_texts_almanax` publishes it with the release that carries the list.

**Approved by the owner on 2026-12-29:** that row no longer says Premium, because the list is for everybody, and it lasts until you delete it or sign out. The migration `20261229_173000_legal_texts_almanax_row` publishes it in the same release, after the one above.

**Added on 2026-12-29, approved by the owner on 2026-12-30:** the date Premium ended (`ta-web:compartidas-hasta`), a new row. The migration `20261229_210000_legal_texts_shared_until` publishes it with the release that makes sharing between checklists Premium only.

**Added on 2026-12-29, approved by the owner on 2026-12-30:** the path of the Dofus guide that was opened (`ta-web:camino-dofus`), a new row. The migration `20261230_020000_legal_texts_dofus_way` publishes it with the release that makes the site keep it (2.0).

**Added on 2027-01-01, waiting for the owner's reading:** the day up to which the news were seen (`ta-web:novedades-vistas`), a new row. The migration `20270101_190000_legal_texts_news_seen` publishes it with the release that marks what is new (2.0).

Target: the Payload page with slug `politica-de-cookies`. The controller's name stays as a placeholder here because the repository is public; the published page carries it. Everything below the horizontal rule is the page copy, in Spanish.

The site's own items need no consent: each is strictly necessary for a service the person asks for (signing in, syncing progress) or remembers a choice of the person. Advertising cookies do need it in the EEA, the UK and Switzerland. The consent banner there is Google's certified message (AdSense, Privacy & messaging), which Torre publishes in AdSense. The site adds no banner of its own, and with Auto ads Google shows the revocation link by itself (support.google.com/admanager/answer/10114217).

---

# Política de cookies

**Última actualización: 23 de diciembre de 2026**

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
| better-auth.state (con el prefijo __Secure- en https) | Comprueba que la vuelta desde Google o Discord corresponde al inicio de sesión que empezaste aquí. Solo se crea si entras con uno de ellos y no es accesible desde scripts | 5 minutos |
| payload-token | Mantiene la sesión de quienes editan el sitio en el panel de administración. Los visitantes no la reciben | 2 horas |
| __prerender_bypass | Permite a quienes editan el sitio ver la vista previa de los borradores. Los visitantes no la reciben | Sesión |

### Almacenamiento del navegador

Estos datos se guardan en tu navegador. Si no tienes cuenta, no se envían al servidor. Si tienes cuenta, tu progreso y tu planificador se sincronizan con ella, como explica la [política de privacidad](/politica-de-privacidad).

| Nombre | Para qué | Duración |
|---|---|---|
| ta-mode y ta-theme | Copia de tus preferencias de modo y tema, para recuperarlas si se borran las cookies | Hasta que las borres |
| ta-web:progress | Guarda el progreso que marcas en las checklists | Hasta que lo borres o cierres sesión |
| ta-web:planner y ta-web:planner: con el código de tu personaje | Guarda lo que marcas en el planificador: los Dofus que eliges, las mazmorras que ya hiciste y los objetos que ya tienes | Hasta que lo borres. Lo de tus personajes se borra también al cerrar sesión, cuando ya está en tu cuenta |
| ta-web:backup-at | Recuerda la fecha de la última copia de seguridad de tu progreso que descargaste | Hasta que lo borres |
| ta-web:notice-closed | Recuerda el aviso de la portada que cerraste, para no volver a mostrarlo | Hasta que lo borres |
| ta-web:progress-queue, ta-web:progress-sync y ta-web:progress-sync-lock | Solo con la sesión iniciada. Guardan los cambios de progreso que aún no llegaron al servidor, para no perderlos sin conexión, y evitan que dos pestañas los envíen a la vez | Hasta que cierras sesión |
| ta-web:progress-guest | Solo con la sesión iniciada. Aparta el progreso que había en este navegador antes de entrar en tu cuenta, para devolverlo al salir | Hasta que cierras sesión o lo importas |
| dofus-checklists:shared, las que acaban en _clean_v y un número (por ejemplo, dofus_nebuloso_clean_v1) y las que empiezan por el nombre de una checklist antigua (silvestre:, hielos:, global:, nebuloso:, todos: o cosecha:) | Solo si usaste las checklists de nuestra web anterior en este navegador. Guardan lo que marcaste en ellas. Esta web solo las lee, para pasar ese avance a tu progreso: no las crea, no las cambia y no las borra, tampoco al cerrar sesión | Hasta que las borres en tu navegador |
| ta-web:character y ta-web:recent-characters | Solo con la sesión iniciada. Recuerdan tus personajes (nombre, servidor y clase), con cuál estás y los últimos que usaste | Hasta que cierras sesión |
| ta-web:resume | Solo con Premium. Recuerda la última página y el paso de cada personaje, para «Seguir donde ibas» | Hasta que cierras sesión |
| ta-web:tablero-borradores (almacenamiento de la pestaña) | Solo si escribes en el tablero de anuncios o en un intercambio. Guarda lo que escribes y aún no envías | Hasta que lo envías, cierras la pestaña o cierras sesión |
| ta-web:tablero-vuelta (almacenamiento de la pestaña) | Solo si abres el tablero desde un paso o una guía. Recuerda el sitio exacto del que venías, para volver a él | Hasta que vuelves, cierras la pestaña o cierras sesión |
| ta-web:tablero-aviso | Solo si alguien te responde en el tablero. Recuerda la última respuesta de la que te avisamos, para no repetir el aviso | Hasta que cierras sesión |
| ta-web:tablero-intercambios-vuelta (almacenamiento de la pestaña) | Solo si abres los intercambios desde la lista del Ocre. Recuerda el sitio exacto del que venías, para volver a él | Hasta que vuelves, cierras la pestaña o cierras sesión |
| ta-web:tablero-intercambios-aviso | Solo si hay algo nuevo en un intercambio tuyo. Recuerda lo último de lo que te avisamos, para no repetir el aviso | Hasta que cierras sesión |
| ta-web:juegos | Solo si juegas a uno de los juegos. Recuerda tu mejor partida de cada uno. No te identifica | Hasta que lo borres |
| ta-encima-ajustes, ta-encima:tamano y ta-encima: con el nombre de la guía | Solo si usas «Encima del juego». Recuerdan cómo quieres ver la ventana (las capturas, el tamaño de la letra, el modo y qué hace al marcar una misión) y el paso en el que quedaste en cada guía | Hasta que cierras sesión |
| ta-web:checklist-settings | Solo si cambias los ajustes de una checklist, su filtro de pasos o «Ocultar las que tengo» en la del Dofus Ocre. Recuerda cómo quieres usar las checklists (qué paso se abre, qué se enseña en la lista y en cada paso, y el tamaño de la letra). No te identifica | Hasta que lo borres o cierres sesión |
| ta-web:almanax | Solo si cambias tu lista de ofrendas del Almanax. Recuerda tu lista de ofrendas del Almanax: los días que eliges, el servidor y cuántas ofrendas haces. No te identifica | Hasta que lo borres o cierres sesión |
| ta-web:compartidas-hasta | Solo si tuviste Premium y se te acabó. Recuerda qué día se acabó, para saber hasta cuándo se sincronizaron tus checklists | Hasta que vuelves a tener Premium o cierras sesión |
| ta-web:camino-dofus (almacenamiento de la pestaña) | Solo si abres la guía de un Dofus. Recuerda el camino de esa guía, para seguirlo cuando abres sus misiones. No te identifica | Hasta que cierras la pestaña |
| ta-web:novedades-vistas | Recuerda hasta qué día viste las novedades de la web, para señalar lo nuevo. No te identifica | Hasta que lo borres |
| ta-web:offline | Solo si guardas guías sin conexión. Recuerda qué guías tiene guardadas este dispositivo | Hasta que cierras sesión o las quitas |
| ta-offline-pages-v1 y ta-offline-assets-v1 (caché del navegador) | Solo si guardas guías sin conexión. Guardan esas guías y sus imágenes, para leerlas sin conexión. No contienen datos de tu cuenta | Hasta que cierras sesión o las quitas |
| ta-panel-nav-folds | Recuerda qué grupos del menú del panel dejaron plegados quienes editan el sitio. Los visitantes no lo reciben | Hasta que lo borren |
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
