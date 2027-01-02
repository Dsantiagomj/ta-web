# Privacy policy: draft for Torre

**Status: published on 2026-12-12. Advertising clauses added and published on 2026-12-14, the day ads went live (ADS_ENABLED). The quest-comments clauses (task CMT-5) were published on 2026-12-13.** Torre approved the first version on 2026-12-10. On 2026-12-12 it was cut down to the site and member accounts, because Premium and payments are on hold since 2026-12-11, and checked again against the code. A quick check by the gestor is still recommended (T0.2). It is written from what the code does today (AGENTS.md, `docs/legacy/security.md`, `src/lib/members/`, `src/lib/monitoring/`, `src/lib/analytics/`). It is not legal advice.

**Approved by the owner on 2026-12-22, published on 2026-12-23:** the cookies `ta-member`, `ta-premium` and `ta-device` in section 8, the browsers a member signs in from in sections 2 and 6, and «12 meses» instead of «1 año».

**Approved by the owner on 2026-12-23 (proposed on 2026-12-22), published that day:** the browser storage missing from section 8 (checked key by key against the code); Premium status, notes, saved guides, groups, undoable imports and account blocks in sections 2 and 6; the planner, saved in the account since the same release; the imports row (the same release deletes expired imports for every account); and the database copies in Cloudflare (sections 4 and 6). Whether `ta-device` needs consent is an open legal question for the gestor; these texts take no side.

**Approved by the owner on 2026-12-23 (proposed on 2026-12-23), published that day:** the email sign-ups that create no account, in sections 2 and 6 (PR #565, `member_rate_limit` rows `signup-device:…`, checked against `src/lib/members/devices.ts`).

**How it went live:** on 2026-12-23, with v1.26.0. The migration `20261223_120000_legal_texts` published everything above and dated the page that day. It does not run again: publish later changes in the panel, or with a new migration.

**Approved by the owner on 2026-12-23, published that day:** the notice board (C1), in sections 2, 3, 6, 8 and 9. The migration `20261223_184500_legal_texts_board` published it that day with v1.27.0, and the board was turned on (`BOARD_ENABLED`) once the public page showed it. The migration does not run again.

**Approved by the owner on 2026-12-24:** in «Si usas el tablero de anuncios», who can work out who filed a report. The migration `20261224_000500_legal_texts_board_reports` publishes it with the next release, on its own: it does not wait for the soul trades. It does not run again.

**Approved by the owner on 2026-12-23, and on 2026-12-24 the sentence about who filed a report:** the soul trades (C2), in sections 2, 3, 6, 8 and 9. The migration `20261224_001500_legal_texts_trades` publishes it with the release that carries the soul trades. They are turned on (`TRADES_ENABLED`) only after the public page shows it. The migration does not run again.

Task LEGAL-1 of `cuentas-premium`. Target: the Payload page with slug `politica-de-privacidad`. Publish it together with the terms (`terminos-borrador.md`, slug `terminos`) before beta testers give us their email, and before publishing the Google OAuth consent screen. Everything below the horizontal rule is the page copy, in Spanish.

**Approved by the owner on 2026-12-24:** the games' daily challenge and its public monthly ladder, in sections 2, 3, 6 and 8. The migration `20261224_181000_legal_texts_games` publishes it with the release that links the games from the menu. It does not run again.

**Approved by the owner on 2026-12-26:** the settings of «Encima del juego» (`ta-encima-ajustes`), in the row that already named its text size and step (section 8). The migration `20261226_194500_legal_texts_overlay_settings` publishes it with the release that carries the settings. It does not run again.

**Approved by the owner on 2026-12-26:** the settings of the checklists (`ta-web:checklist-settings`), a new row in section 8. The migration `20261227_000500_legal_texts_checklist_settings` publishes it with the release that carries the settings.

**Approved by the owner on 2026-12-27:** that row also says the step filter and «Ocultar las que tengo» of the Dofus Ocre write the key, and that it lasts until you delete it or sign out. The migration `20261227_013000_legal_texts_checklist_settings_row` publishes it in the same release, after the one above.

**Approved by the owner on 2026-12-28:** the list of offerings of the Almanax (`ta-web:almanax`), a new row in section 8. The migration `20261229_120000_legal_texts_almanax` publishes it with the release that carries the list.

**Approved by the owner on 2026-12-29:** that row no longer says Premium, because the list is for everybody, and it lasts until you delete it or sign out. The migration `20261229_173000_legal_texts_almanax_row` publishes it in the same release, after the one above.

**Added on 2026-12-29, approved by the owner on 2026-12-30:** the date Premium ended (`ta-web:compartidas-hasta`), a new row in section 8. The migration `20261229_210000_legal_texts_shared_until` publishes it with the release that makes sharing between checklists Premium only.

**Added on 2026-12-29, approved by the owner on 2026-12-30:** the path of the Dofus guide that was opened (`ta-web:camino-dofus`), a new row in section 8. The migration `20261230_020000_legal_texts_dofus_way` publishes it with the release that makes the site keep it (2.0).

**Added on 2027-01-01, waiting for the owner's reading:** the day up to which the news were seen (`ta-web:novedades-vistas`), a new row in section 8. The migration `20270101_190000_legal_texts_news_seen` publishes it with the release that marks what is new (2.0).

## Note for Torre

### What changes against the published policy

| Section | Before | Now |
|---|---|---|
| Data | «No sign-up, no forms, no payments» | Accounts with email and password, Google and Discord; character profiles; account image; cloud progress |
| Database | Neon | Railway Postgres. Neon is no longer used since 2026-12-04 |
| Recipients | Railway, Neon, Cloudflare, Sentry, Google (YouTube) | Adds Resend (email), Google and Discord (sign-in), Cloudflare Turnstile; drops Neon |
| Statistics | Page views only | Also four anonymous sign-up and import events, never with an email |
| Cookies | Generic | Table with each cookie and its purpose; session cookies only for members |
| Retention | Generic | Per data type |
| Rights | Write to the contact email | Same, with a one-month deadline, plus export and delete from the account page |
| Minors | «Not aimed at minors» | Minimum age 14 to create an account |
| Admin panel | Same | Same |
| Sentry | «No visitor data» | Kept, and now says what is dropped |

### Advertising (2026-12-14)

Added when ads went live. Grounded in `src/lib/ads/` and AGENTS.md (Ads):

- **Networks:** Google AdSense (Auto ads, and Google's certified consent message from Privacy & messaging) and flower-ads, whose tag only loads Seedtag. Torre manages them in the «Publicidad» panel; if he adds a network there, add it here.
- **Consent:** visitors from the EEA, the UK and Switzerland get Google's message. Networks marked «waits for consent» (Seedtag) load only after it answers. With Auto ads, Google shows the revocation link by itself.
- **No ads:** Premium members, `/entrar`, `/cuenta`, the panel and draft previews.
- **We send nothing:** the networks get what any third-party script on the page gets (IP, browser, the page). We never pass them an email or an account id.
- **Retention:** Google's ad cookies last up to 13 months; Seedtag's follow its own policy.
- **Notice:** section 12 promises to announce important changes before they apply. Ads went live the same day as this text, so announce it on the home notice.

### Quest comments (CMT-5)

Added for Wave E (quest comments, D-16). Grounded in `src/lib/comments/` and the `member_comment*` tables:

- **Data:** the comment text, its guide, dates and status (published or hidden); the reports a member files (comment, reason, date); the block a moderator puts on an account.
- **Public:** comments are public. They show the name of the member's main character and its class image, or the account name when there is no character. That account name can come from Google or Discord, so the text says so.
- **Moderation:** after publication. Three reports hide a comment until a moderator reviews it. Moderators are panel users with the «Moderar comentarios» permission, plus admins.
- **Retention:** deletes are real deletes. A comment goes when its author or a moderator deletes it, or when the account is deleted. Reports go with the comment or with the reporter's account. A block lasts until a moderator lifts it in the panel or the account is deleted.
- **Export:** the account export includes comments and the reports the member filed.

### Notice board (C1)

Added for the notice board. Grounded in `src/lib/board/` and the `member_post*` and `member_mute` tables:

- **Data:** posts, messages, which conversations a member is in and when each was last read, reports, the people a member blocks, and the character's level (asked the first time, saved with the character).
- **Who reads what:** any signed-in account reads the posts; only the author and those who replied read a conversation. Without an account there is nothing. The name shown is always the character's, never the account's.
- **Moderation:** the same panel permission as the comments. Moderators see what was reported or is hidden and, for a message, the two before and the two after; never a whole conversation. The queue never says who filed a report, but in a conversation of two people a moderator can work it out. Three reports hide a post or a message until its review.
- **Retention:** a post lives 3 days (`POST_TTL_MS`), renewable; its conversation can be read for 7 more (`CLOSED_THREAD_MS`) and then goes. What waits for a review stays up to 30 more days (`REPORTED_WAIT_MS`), only for moderators, even if its author deletes the post. Deleting the account deletes it all at once. The clean-up runs with the board's own traffic, at most once an hour.
- **A sent message cannot be deleted on its own:** it goes with the post, with the account, or when a moderator deletes it. The text says so.
- **Minors:** accounts start at 14, so members who write to each other can be minors. Section 9 says it, and reporting and blocking ship with the first version.
- **Browser storage:** `ta-web:tablero-borradores` and `ta-web:tablero-vuelta` (`sessionStorage`), `ta-web:tablero-aviso` (`localStorage`). Signing out clears the three. They are also proposed for the cookies page.
- **Export:** the account export includes the member's posts, messages, conversations, reports and blocked people, never what others wrote.

**Approved by the owner on 2026-12-30:** the Ko-fi donations that give Premium, in sections 2, 3, 4 and 6. The migration `20261230_150000_legal_texts_support` publishes it with the release that carries them. They are turned on (`KOFI_WEBHOOK_TOKEN`) only after the public page shows it.

### Ko-fi donations

Grounded in `src/lib/support/` and its member tables:

- **What arrives:** Ko-fi sends every donation to Torre's page, also the ones of people with no account here: name, email, message, amount, currency and date. The message is only read to find the account's code. Neither it nor the email is stored.
- **What is kept:** the payment id, the date, the amount and a keyed hash of the email. The name only while the payment has no account.
- **Retention:** with an account, as long as the account. Without one, 90 days.

### Soul trades (C2)

Added for the soul trades. Grounded in `src/lib/trades/` and its member tables:

- **Data:** whether a character offers its spare souls and how many it keeps, the trades with each offer, their messages, and what a confirmed trade changed in the Ocre list (kept so it can be undone).
- **Who reads what:** signed-in accounts with a character on the same server see what a character gives and, of the souls they have to spare, which ones it is missing. Nobody is listed before offering. Only the two sides read a trade.
- **Moderation:** the same panel permission as the comments and the board. For a message, the two before and the two after; for a person, the last four messages. The queue never says who filed the report, but a trade has only two people, so a moderator can work it out.
- **Retention:** 3 days to answer an offer, 7 to confirm an accepted one, 7 more to read a finished one. What waits for a review stays up to 30 more days, only for moderators. Deleting the account deletes it all at once.
- **Browser storage:** `ta-web:tablero-intercambios-vuelta` (`sessionStorage`) and `ta-web:tablero-intercambios-aviso` (`localStorage`). Signing out clears both.

### Published values

Published on 2026-12-12 by Daniel's session, with the contact address torrentearcano@gmail.com and Torre's full name as controller (taken from his panel account; it stays as `[NOMBRE DE TORRE]` here because the repository is public). No NIF or postal address is published, as on the earlier legal pages.

### Decided in this version

- **Account deletion.** Deleting the account from «Privacidad» erases it and everything that hangs from it at once (`/api/cuenta/borrar`). Backups drop it within 33 days: the volume on Railway keeps the last 14 daily dumps, and since 2026-12-22 each dump also goes to Cloudflare R2, up to 3 days late, and stays there 30 days. The text says 35 days.
- **Inactive accounts.** No process deletes them, so the text promises nothing. Add a row if one is built.
- **Rate-limit counters.** The text says what the code does: each counter resets when its window ends. Purging old rows is a follow-up, not a promise in the text.
- **Umami retention.** Umami keeps its statistics with no fixed period; the text says so, and that they identify nobody.

### Open decisions (none blocks publishing)

1. **Who the controller is.** The text names Torre. The Torre-Daniel agreement (T0.2) may make it joint control or a processor relationship. Ask the gestor.
2. **Sessions.** The code stores IP and user agent per session (30 days, rolling). Better Auth deletes the row on sign-out.
3. **Server logs.** Railway and Cloudflare keep logs with the IP. We do not set those periods; the text refers to each provider and gives no number.
4. **Database region.** Railway region is `us-east4` (United States), so this is an international transfer, covered in section 5. A European region would avoid it.
5. **Umami IP.** Confirm it does not store the raw IP (version and settings). The text only claims no cookies, no identification between visits and no member identifier, which the code guarantees.
6. **Transfer framework.** Confirm per provider whether it is in the EU-US Data Privacy Framework or relies on standard contractual clauses. The text is general.
7. **Data protection officer.** Probably not required at this scale. Ask the gestor.
8. **Ko-fi.** Added on 2026-12-30 (see «Ko-fi donations»). Confirm with the gestor the legitimate interest for the donations of people with no account.

### When Premium comes back

Restore from the 2026-12-10 version in git history: the «Estado de Premium» data row, the «Si te suscribes a Premium» section, the two Premium rows in section 3 (contract and tax obligation), the payment-platform recipient (Polar or Paddle), the payment platform in section 5, the subscription retention row (period from the gestor, usually 4 to 6 years in Spain), and «pagos» in the Sentry paragraph.

### Claims not grounded in code

- Retention periods of Railway and Cloudflare logs.
- That Umami does not keep the raw IP (depends on its configuration).
- What Google, Discord and Resend do internally. The text only says what we send them.

---

# Política de privacidad

**Última actualización: 23 de diciembre de 2026**

Esta política explica qué datos trata Torrente Arcano cuando visitas torrentearcano.com, y cuando creas una cuenta. Está escrita para que se entienda sin conocimientos legales.

## 1. Quién es el responsable

- **Responsable:** [NOMBRE DE TORRE] (Torrente Arcano).
- **Contacto:** torrentearcano@gmail.com.
- **Sitio:** torrentearcano.com.

## 2. Qué datos tratamos

### Si solo visitas el sitio

Las guías, las checklists y el resto de páginas se pueden usar sin cuenta.

- **Datos técnicos de la conexión.** Tu IP, el navegador, el sistema y el idioma llegan a nuestros proveedores de alojamiento y de red al servirte la página. Los usamos para que el sitio funcione y para frenar abusos.
- **Estadísticas.** Usamos Umami, instalado por nosotros en nuestros propios servidores. Registra la página que ves (sin parámetros ni fragmentos), la página de origen, el idioma, el tamaño de pantalla y el título. También cuenta, sin saber quién eres, cuándo se empieza y se termina un registro (y si fue con correo, Google o Discord) y cuándo se ofrece y se hace una importación del progreso guardado en el navegador (con el número de grupos). No usa cookies, no te identifica entre visitas y no recibe nunca tu correo ni ningún identificador de cuenta.
- **Almacenamiento en tu navegador.** Guardamos tus preferencias y tu progreso en tu dispositivo (ver el apartado 8). Esos datos no salen de tu navegador mientras no tengas cuenta.
- **Publicidad.** El sitio se mantiene con anuncios de Google AdSense y de Seedtag (a través de flower-ads). Sus scripts se cargan desde sus servidores, así que reciben tu IP, tu navegador y la página que ves, y pueden usar cookies o tecnologías parecidas para mostrar anuncios, medirlos y, si lo aceptas, personalizarlos. Nosotros no les damos tu correo ni ningún dato de tu cuenta. Si visitas desde el Espacio Económico Europeo, el Reino Unido o Suiza, el mensaje de consentimiento de Google te pregunta antes, y Seedtag no se carga hasta que respondes. No mostramos anuncios a quienes tienen Premium, ni en las páginas de entrar y de tu cuenta.
- **Vídeos de YouTube.** El reproductor no se carga hasta que pulsas reproducir, y se sirve desde `youtube-nocookie.com`. Desde ese momento, Google recibe los datos que reciba cualquier visita a YouTube.
- **Enlaces a Twitch, Kick, YouTube, Discord y Ko-fi.** Son enlaces. Al abrirlos, mandas tus datos a esos servicios, que tienen sus propias políticas.

### Si creas una cuenta

Guardamos en nuestra base de datos:

| Dato | Para qué |
|---|---|
| Nombre, correo y si el correo está verificado | Identificarte y escribirte |
| Imagen de cuenta: la que subas tú (la guardamos reducida y sin metadatos) o la foto que envíe Google o Discord si entras con ellos | Mostrarla en tu cuenta |
| Clave, solo en forma de huella cifrada (hash). Nunca la guardamos en claro | Entrar con correo y clave |
| Cuentas vinculadas (Google, Discord): identificador en ese servicio y los permisos y tokens que nos da | Entrar con ese servicio |
| Sesiones: identificador, fecha de creación y caducidad, tu IP y tu navegador | Mantenerte conectado y dejarte cerrar sesiones |
| Navegadores desde los que te registras o entras: una huella cifrada del código de `ta-device` y otra de tu IP, si fue el del registro, y la primera y la última vez | Limitar cuántas cuentas se crean desde un mismo navegador y frenar abusos |
| Registros con correo que no crean una cuenta nueva: una huella cifrada del código de `ta-device`, otra del correo que escribiste y la fecha en que termina el plazo | Limitar cuántos registros se hacen desde un mismo navegador y frenar abusos |
| Códigos de verificación y de cambio de clave o de correo, con su caducidad | Verificar el correo y recuperar la cuenta |
| Contadores de límite de uso (IP y ruta, o una huella cifrada de tu correo) | Frenar el abuso del registro y de los correos |
| Personajes: nombre y, si los eliges, clase, sexo, servidor y nivel | Organizar tu progreso y, si usas el tablero o cambias almas, decir con quién juegas |
| Estado de Premium: origen, plan, estado y fin del periodo | Activar las funciones de Premium |
| Donaciones en Ko-fi que te dieron Premium: su identificador, la fecha, el importe y una huella cifrada del correo con el que donaste | Darte los días de Premium de cada una, una sola vez |
| Tu código para las donaciones de Ko-fi | Saber qué donaciones son tuyas |
| Progreso: misiones, pasos, objetos y almas, con la fecha de cada cambio | Sincronizar tus checklists entre dispositivos |
| Planificador: los Dofus que eliges, las mazmorras que ya hiciste y los objetos que ya tienes, por personaje, con la fecha de cada cambio | Sincronizar el planificador entre dispositivos |
| Importaciones de progreso: la fecha y cómo estaba antes cada dato que cambiaron | Dejarte deshacer una importación |
| Notas que escribes en los pasos de las guías | Mostrártelas en cualquier dispositivo. Solo las ves tú |
| Guías que guardas para leer sin conexión, y cuándo las guardaste y las abriste | Mantener tu lista y avisarte cuando cambian |
| Grupos de checklists: quién los creó, qué personajes están y desde cuándo | Compartir el avance de una checklist. Los demás del grupo ven tu personaje y los pasos que completaste en ella |
| Comentarios: el texto, la guía en la que lo escribes, la fecha de publicación y de edición, y si está publicado u oculto | Publicarlos en la guía |
| Anuncios del tablero: para qué buscas gente y cuánta falta, el texto, el personaje con el que publicas, quién se sumó y las fechas | Mostrarlos a quienes tienen cuenta, para que encuentres con quién jugar |
| Mensajes del tablero: el texto, el personaje con el que escribes y la fecha | Mostrarlos a quienes están en esa conversación |
| Conversaciones del tablero en las que estás y cuándo leíste cada una por última vez | Avisarte de las respuestas nuevas |
| Almas que ofreces para cambiar: si publicas tus repetidas, desde cuándo y cuántas te guardas | Mostrarlas, con las que te faltan, a quienes tienen cuenta y un personaje en tu servidor, para que encuentres con quién cambiar |
| Intercambios de almas: con quién, qué da cada uno en cada oferta, en qué va, las fechas y cuándo lo leíste por última vez | Hacer el intercambio y avisarte de lo nuevo |
| Mensajes de un intercambio: el texto, el personaje con el que escribes y la fecha | Mostrarlos a la otra persona del intercambio |
| Lo que cambió en tus almas al confirmar un intercambio: cuántas tenías y cuántas quedaron | Dejarte deshacerlo |
| Retos diarios de los juegos: el juego, el día, la ronda en la que vas, cuántos nombres fallaste en ella, tus puntos y cuándo viste o contestaste la última | Darte los puntos, dejarte seguir un reto a medias y hacer la clasificación del mes |
| Personas que bloqueas en el tablero o en un intercambio y la fecha | Que no veas lo suyo ni esa persona lo tuyo |
| Reportes que haces de un comentario, un anuncio, un mensaje o una persona: cuál, el motivo y la fecha | Moderar los comentarios, el tablero y los intercambios |
| Bloqueo para comentar, para publicar y responder en el tablero y para cambiar almas, si un moderador lo decide | Impedir que vuelvas a hacerlo |
| Bloqueo de la cuenta, si lo decidimos por un abuso | Impedir que se vuelva a entrar con ella |

### Si comentas en una guía

Los comentarios son **públicos**: cualquiera puede leerlos, también sin cuenta. Junto a cada comentario mostramos el nombre de tu personaje principal y la imagen de su clase. Si no tienes personaje, mostramos el nombre de tu cuenta, que puede venir de Google o Discord si entraste con ellos. No mostramos nunca tu correo.

Los moderadores ven los comentarios, el nombre con el que se publican y los reportes que reciben, sin saber quién hizo cada reporte. Tres reportes ocultan un comentario hasta que un moderador lo revisa. No escribas en un comentario datos personales tuyos ni de otras personas.

### Si usas el tablero de anuncios

Los **anuncios** los puede leer cualquiera que haya iniciado sesión. Muestran tu personaje: su nombre, su clase, su nivel y su servidor. No mostramos nunca tu correo ni el nombre de tu cuenta.

Una **conversación** la leen quien publicó el anuncio y todas las personas que respondieron, no solo aquella a la que contestas. Un mensaje enviado no se puede borrar suelto: se borra con el anuncio o con tu cuenta, o si lo borra un moderador.

Los moderadores no leen las conversaciones. Solo ven lo que alguien reporta y, si es un mensaje, los dos anteriores y los dos siguientes. No les decimos quién lo reportó, pero en una conversación de dos personas pueden deducirlo. Tres reportes ocultan un anuncio o un mensaje hasta que un moderador lo revisa. Si bloqueas a alguien, no se lo decimos.

No compartas en el tablero tu contraseña ni datos personales, tuyos o de otras personas: teléfono, dirección, redes o lugar de estudio o trabajo.

### Si cambias almas

Cambiar almas es opcional. Mientras no ofrezcas tus repetidas, no sales en la lista de nadie.

Si las **ofreces**, quienes tienen cuenta y un personaje en tu mismo servidor ven el nombre, la clase y el servidor de tu personaje, qué almas repetidas das y cuántas, **qué almas te faltan** de las que esa persona tiene repetidas, y si entraste hoy o esta semana. No mostramos nunca tu correo ni el nombre de tu cuenta. Puedes dejar de ofrecerlas cuando quieras. Si pasas 14 días sin entrar, dejas de salir hasta que vuelvas.

Un **intercambio** y su conversación los leen solo las dos personas que lo hacen. Si ofreces un cambio a alguien, esa persona ve tu personaje y las almas que propones, aunque no publiques tus repetidas. Un mensaje enviado no se puede borrar suelto: se borra con el intercambio o con tu cuenta, o si lo borra un moderador.

Cuando confirmas un cambio, actualizamos las almas de tu lista del Ocre. Guardamos cuántas tenías antes para que puedas deshacerlo.

Los moderadores no leen las conversaciones. Si alguien reporta un mensaje, ven ese mensaje, los dos anteriores y los dos siguientes. Si reporta a una persona, ven los últimos cuatro mensajes. No les decimos quién hizo el reporte, pero en un intercambio, al ser solo dos personas, pueden deducirlo. Si bloqueas a alguien, no se lo decimos.

No compartas en una conversación tu contraseña ni datos personales, tuyos o de otras personas.

### Si juegas al reto del día

Las partidas libres no se guardan en tu cuenta. Tu mejor partida queda solo en tu navegador (ver el apartado 8).

El reto del día se guarda, porque suma puntos en la clasificación del mes. La clasificación es **pública**: cualquiera puede verla, también sin cuenta. Muestra el nombre de tu personaje principal, la imagen de su clase, su servidor, tus puntos y cuántos retos jugaste ese mes. No mostramos nunca tu correo ni el nombre de tu cuenta.

Si no quieres salir en ella, juega solo partidas libres. Tampoco sales si no tienes un personaje con clase o si un moderador te bloqueó.

### Si donas a Torre en Ko-fi

Pagas en Ko-fi, nunca aquí: no recibimos los datos de tu tarjeta. Ko-fi nos avisa de cada donación, **también si no tienes cuenta en esta web**, para dar Premium a quien donó.

De cada donación recibimos tu nombre, tu correo, el mensaje, el importe y la fecha. El mensaje solo se usa para buscar en él tu código. Ni el mensaje ni el correo se guardan.

Si sabemos de qué cuenta es, le damos el Premium y borramos el nombre. Si no, guardamos un tiempo el nombre, el importe, la fecha y una huella cifrada del correo, por si esa cuenta aparece (ver el apartado 6). Los administradores pueden ver ese nombre, el importe y la fecha.

### Panel de administración

Quienes editan el contenido tienen un usuario con nombre, correo y clave cifrada. Es un acceso aparte del de los miembros. Los moderadores de los comentarios, del tablero y de los intercambios son usuarios del panel con ese permiso.

### Errores técnicos

Usamos Sentry para saber cuándo falla algo en el servidor. Configuramos Sentry para que no reciba usuario, IP, cookies, cabeceras, cuerpos de peticiones ni parámetros de la dirección, y para que las rutas de cuentas y progreso no envíen contenido. Además, sustituimos cualquier texto con forma de correo por «[correo]» antes de enviarlo.

## 3. Para qué usamos los datos y con qué base legal

| Finalidad | Base legal (RGPD, art. 6) |
|---|---|
| Crear y mantener tu cuenta, sincronizar tu progreso, enviarte correos de verificación y de recuperación | Ejecución del servicio que pides (art. 6.1.b) |
| Seguridad: límites de uso, protección contra bots, registro de sesiones, detección de errores | Interés legítimo en proteger el sitio y las cuentas (art. 6.1.f) |
| Publicar tus comentarios en la guía | Ejecución del servicio que pides (art. 6.1.b) |
| Publicar tus anuncios del tablero y hacer llegar tus mensajes | Ejecución del servicio que pides (art. 6.1.b) |
| Mostrar las almas que ofreces y las que te faltan, y hacer llegar tus ofertas y mensajes | Ejecución del servicio que pides (art. 6.1.b) |
| Guardar tus retos diarios de los juegos y mostrar tu puesto en la clasificación | Ejecución del servicio que pides (art. 6.1.b) |
| Darte Premium por una donación en Ko-fi | Ejecución del servicio que pides (art. 6.1.b) |
| Guardar un tiempo las donaciones que no sabemos de qué cuenta son | Interés legítimo en dar el Premium a quien donó (art. 6.1.f) |
| Moderar los comentarios, el tablero y los intercambios: revisar reportes, ocultar o borrar lo reportado y bloquear cuentas | Interés legítimo en mantener un sitio respetuoso y libre de abusos (art. 6.1.f) |
| Estadísticas de visitas y de uso sin cookies | Interés legítimo en saber qué páginas sirven (art. 6.1.f) |
| Mostrar y medir anuncios, y personalizarlos | Tu consentimiento, que te pide el mensaje de Google en el EEE, el Reino Unido y Suiza (art. 6.1.a) |
| Cargar el reproductor de YouTube | Tu consentimiento al pulsar reproducir (art. 6.1.a) |
| Entrar con Google o Discord | Tu consentimiento al elegir ese método (art. 6.1.a) |

No tomamos decisiones automatizadas que te afecten legalmente. No vendemos tus datos ni damos los de tu cuenta a las redes de publicidad.

## 4. Quién recibe tus datos

Trabajamos con estos proveedores, que tratan datos por nuestra cuenta o por la suya, según el caso.

| Proveedor | Para qué | Qué recibe |
|---|---|---|
| Railway | Alojamiento de la web, de la base de datos (cuentas, personajes y progreso) y de Umami; copias de seguridad | Todo lo que guardamos en el apartado 2 |
| Cloudflare | Red, protección contra bots, alojamiento de imágenes, Turnstile (desafío anti-robots en el registro y en la recuperación de clave) y una segunda copia de seguridad de la base de datos | Tu IP y los datos técnicos de la conexión; el resultado del desafío; en las copias, todo lo que guardamos en el apartado 2 |
| Resend | Envío de correos de verificación, recuperación y cambio de correo | Tu correo y el enlace del mensaje |
| Sentry | Registro de errores del servidor | Datos técnicos del error, sin usuario ni IP |
| Google | Inicio de sesión con Google; YouTube si pulsas reproducir; publicidad (AdSense) y su mensaje de consentimiento | Para el inicio de sesión, tu nombre, correo, foto y si el correo está verificado. YouTube y AdSense, lo propio de una visita: IP, navegador, la página y sus cookies |
| flower-ads y Seedtag | Publicidad | Lo propio de una visita: IP, navegador, la página y sus cookies |
| Discord | Inicio de sesión con Discord | Tu identificador, nombre, correo y foto |
| Ko-fi | Donaciones a Torre | Lo que escribes allí al donar, con tu código si lo pones. No le damos nada de tu cuenta |

Umami y la base de datos son nuestros, aunque corren en servidores de Railway. Google, Discord, flower-ads y Seedtag tienen sus propias políticas. Puedes ver [cómo usa Google los datos de los sitios que usan sus servicios](https://policies.google.com/technologies/partner-sites) y desactivar los anuncios personalizados de Google en su [configuración de anuncios](https://adssettings.google.com).

## 5. Transferencias internacionales

Nuestros servidores en Railway están en Estados Unidos, y varios proveedores (Cloudflare, Resend, Sentry, Google, Discord y las redes de publicidad) tratan datos fuera del Espacio Económico Europeo. Esas transferencias se amparan en las garantías que prevé el RGPD, como las cláusulas contractuales tipo de la Comisión Europea o la decisión de adecuación del Marco de Privacidad de Datos UE-EE. UU. cuando el proveedor está adherido. Puedes pedirnos más información en torrentearcano@gmail.com.

## 6. Cuánto tiempo los conservamos

| Dato | Plazo |
|---|---|
| Datos de la cuenta, personajes, imagen, progreso, planificador, notas, guías guardadas y grupos | Mientras tengas la cuenta. Si la borras, se borran en ese momento, también tus anuncios y mensajes del tablero y tus intercambios con su conversación, aunque estén reportados |
| Importaciones de progreso | 30 días, mientras puedes deshacerlas. Después se borran |
| Comentarios | Hasta que los borres tú o un moderador, o borres tu cuenta |
| Anuncios del tablero y sus conversaciones | Un anuncio dura 3 días desde que lo publicas o lo renuevas. Su conversación se puede leer 7 días más y después se borra todo. Si borras el anuncio, se borra en ese momento con su conversación, salvo que haya algo reportado sin revisar |
| Anuncios y mensajes del tablero reportados | Hasta que un moderador los revise y, como mucho, 30 días más del plazo anterior, aunque quien publicó el anuncio lo borre. Mientras tanto, si ya se borró o terminó, solo los ven los moderadores |
| Almas que ofreces para cambiar | Hasta que dejes de ofrecerlas, o borres el personaje o la cuenta |
| Intercambios de almas y sus conversaciones | Hay 3 días para contestar cada oferta y 7 para confirmar un cambio aceptado. Cuando termina, se puede leer 7 días más y después se borra todo |
| Intercambios reportados | Hasta que un moderador los revise y, como mucho, 30 días más del plazo anterior. Durante ese tiempo solo los ven los moderadores, y no salen en la descarga de tus datos |
| Retos diarios de los juegos | Mientras tengas la cuenta. Si la borras, se borran en ese momento y dejas de salir en la clasificación |
| Donaciones que te dieron Premium y tu código para ellas | Mientras tengas la cuenta |
| Donaciones que no sabemos de qué cuenta son | 90 días. Después se borran |
| Personas que bloqueas | Hasta que las desbloqueas, o una de las dos cuentas se borra |
| Reportes que haces | Hasta que se borra lo reportado o tu cuenta |
| Bloqueo para comentar, para publicar y responder en el tablero y para cambiar almas, y bloqueo de la cuenta | Mientras exista tu cuenta |
| Sesiones | Hasta que cierras sesión o caducan (30 días desde tu último uso) |
| Navegadores desde los que entras | Mientras tengas la cuenta |
| Registros con correo que no crean una cuenta nueva | 30 días. Después se borran. Se borran antes si ese correo crea su cuenta desde el mismo navegador o si borras la cuenta que lo usa |
| Códigos de verificación y recuperación | Hasta que caducan o se usan |
| Contadores de límite de uso | Se reinician al terminar su ventana de tiempo, que dura de minutos a horas |
| Copias de seguridad | Las 14 últimas copias diarias en Railway y las de los últimos 30 días en Cloudflare. Un dato borrado sale de todas las copias en un máximo de 35 días |
| Cookies de publicidad | Según cada red. Las de Google duran hasta 13 meses |
| Estadísticas de Umami | Sin plazo fijo. Son recuentos que no identifican a nadie |
| Registros del servidor y de la red | Según los plazos de Railway y Cloudflare |
| Panel de administración | Mientras la persona edite el contenido |
| Preferencias y progreso del navegador | Hasta que los borres desde tu navegador |

## 7. Tus derechos

Puedes pedirnos, siempre que se den las condiciones legales:

- **Acceso**: saber qué datos tuyos tenemos y recibir una copia.
- **Rectificación**: corregir datos inexactos.
- **Supresión**: que borremos tus datos.
- **Oposición** a los tratamientos basados en el interés legítimo.
- **Limitación**: que dejemos de usarlos mientras se resuelve una duda.
- **Portabilidad**: recibir tus datos en un formato que se pueda leer y reutilizar.
- **Retirar el consentimiento** cuando lo hayas dado, sin que afecte a lo tratado antes.

**Cómo ejercerlos.** Escribe a torrentearcano@gmail.com desde el correo de tu cuenta, para que podamos comprobar que eres tú. Respondemos en un máximo de un mes. También puedes hacerlo tú mismo desde la sección Privacidad de tu cuenta: descargar todos tus datos en un archivo o borrar la cuenta.

**Reclamación.** Si crees que no tratamos bien tus datos, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es). Te agradeceremos que nos escribas antes, para intentar resolverlo.

## 8. Cookies y almacenamiento del navegador

Estas son las cookies y los datos que guarda el propio sitio. Las redes de publicidad ponen además las suyas; están en la [política de cookies](/politica-de-cookies).

| Nombre | Dónde | Para qué | Duración |
|---|---|---|---|
| `ta-mode`, `ta-theme` | Cookie | Recordar tu modo claro u oscuro y tu tema, para que la página salga bien al cargar | 12 meses |
| `payload-token`, `__prerender_bypass` | Cookie, solo para quienes editan en el panel | Mantener la sesión del panel y ver la vista previa de los borradores | 2 horas y la duración de la sesión |
| `ta-session` (con prefijo `__Secure-` en https) | Cookie, solo si inicias sesión | Mantener tu sesión. No es accesible desde scripts (HttpOnly) | 30 días, que se renuevan con el uso |
| `ta-session-data` | Cookie, solo si inicias sesión | Apoyo de la sesión (copia breve para no consultar la base en cada página) | 5 minutos |
| `ta-last-method` | Cookie, solo si inicias sesión | Recordar si entraste con tu correo, con Google o con Discord, para señalar ese botón la próxima vez. No te identifica | 12 meses |
| `ta-member` | Cookie, solo si has iniciado sesión alguna vez en este navegador | Saber si puede haber una sesión abierta y hace falta consultar tu cuenta. Guarda un 1 o un 0: no te identifica ni da acceso a nada | 12 meses, que se renuevan con el uso. Sin sesión abierta, se borra o guarda un 0 durante 1 día |
| `ta-premium` | Cookie, solo si tienes Premium | Pintar tu tema de Premium desde el primer momento. Guarda un 1 | 12 meses, que se renuevan con el uso. Se borra en la primera página que abres sin sesión o sin Premium |
| `ta-device` | Cookie, si te registras, inicias sesión o empiezas a entrar con Google o Discord | Identificar este navegador con un código al azar, para limitar cuántas cuentas se crean desde él y detectar abusos. No es accesible desde scripts (HttpOnly) | 400 días. No se borra al cerrar sesión ni al borrar la cuenta |
| `better-auth.state` (con prefijo `__Secure-` en https) | Cookie, solo si entras con Google o Discord | Comprobar que la vuelta desde ese servicio corresponde al inicio de sesión que empezaste aquí. No es accesible desde scripts (HttpOnly) | 5 minutos |
| `ta-web:progress` | Almacenamiento local | Tu progreso en las checklists | Hasta que lo borres o cierres sesión |
| `ta-web:planner` y `ta-web:planner:` con el código de tu personaje | Almacenamiento local | Lo que marcas en el planificador: los Dofus que eliges, las mazmorras que ya hiciste y los objetos que ya tienes | Hasta que lo borres. Lo de tus personajes se borra también al cerrar sesión, cuando ya está en tu cuenta |
| `ta-web:notice-closed`, `ta-web:backup-at` | Almacenamiento local | Recordar el aviso que cerraste y cuándo hiciste una copia de tu progreso | Hasta que los borres |
| `ta-web:progress-queue`, `ta-web:progress-sync`, `ta-web:progress-sync-lock` | Almacenamiento local, solo si inicias sesión | Guardar los cambios de progreso que aún no llegaron al servidor, para no perderlos sin conexión, y evitar que dos pestañas los envíen a la vez | Hasta que cierras sesión |
| `ta-web:progress-guest` | Almacenamiento local, solo si inicias sesión | Apartar el progreso que había en este navegador antes de entrar en tu cuenta, para devolverlo al salir | Hasta que cierras sesión o lo importas |
| `dofus-checklists:shared`, las que acaban en `_clean_v` y un número (por ejemplo, `dofus_nebuloso_clean_v1`) y las que empiezan por el nombre de una checklist antigua (`silvestre:`, `hielos:`, `global:`, `nebuloso:`, `todos:` o `cosecha:`) | Almacenamiento local, solo si usaste las checklists de nuestra web anterior en este navegador | Guardar lo que marcaste en ellas. Esta web solo las lee, para pasar ese avance a tu progreso: no las crea, no las cambia y no las borra, tampoco al cerrar sesión | Hasta que las borres en tu navegador |
| `ta-web:character`, `ta-web:recent-characters` | Almacenamiento local, solo si inicias sesión | Recordar tus personajes (nombre, servidor y clase), con cuál estás y los últimos que usaste | Hasta que cierras sesión |
| `ta-web:resume` | Almacenamiento local, solo si tienes Premium | Recordar la última página y el paso de cada personaje, para «Seguir donde ibas» | Hasta que cierras sesión |
| `ta-encima-ajustes`, `ta-encima:tamano` y `ta-encima:` con el nombre de la guía | Almacenamiento local, solo si usas «Encima del juego» | Recordar cómo quieres ver la ventana (las capturas, el tamaño de la letra, el modo y qué hace al marcar una misión) y el paso en el que quedaste en cada guía | Hasta que cierras sesión |
| `ta-web:checklist-settings` | Almacenamiento local, solo si cambias los ajustes de una checklist, su filtro de pasos o «Ocultar las que tengo» en la del Dofus Ocre | Recordar cómo quieres usar las checklists (qué paso se abre, qué se enseña en la lista y en cada paso, y el tamaño de la letra) | Hasta que lo borres o cierres sesión |
| `ta-web:almanax` | Almacenamiento local, solo si cambias tu lista de ofrendas del Almanax | Recordar tu lista de ofrendas del Almanax: los días que eliges, el servidor y cuántas ofrendas haces | Hasta que lo borres o cierres sesión |
| `ta-web:compartidas-hasta` | Almacenamiento local, solo si tuviste Premium y se te acabó | Recordar qué día se acabó, para saber hasta cuándo se sincronizaron tus checklists | Hasta que vuelves a tener Premium o cierras sesión |
| `ta-web:camino-dofus` | Almacenamiento de la pestaña, solo si abres la guía de un Dofus | Recordar el camino de esa guía, para seguirlo cuando abres sus misiones | Hasta que cierras la pestaña |
| `ta-web:novedades-vistas` | Almacenamiento local | Recordar hasta qué día viste las novedades de la web, para señalar lo nuevo. No te identifica | Hasta que lo borres |
| `ta-web:tablero-borradores` | Almacenamiento de la pestaña, solo si escribes en el tablero o en un intercambio | Guardar lo que escribes y aún no envías | Hasta que lo envías, cierras la pestaña o cierras sesión |
| `ta-web:tablero-vuelta` | Almacenamiento de la pestaña, solo si abres el tablero desde un paso o una guía | Recordar el sitio exacto del que venías, para volver a él | Hasta que vuelves, cierras la pestaña o cierras sesión |
| `ta-web:tablero-aviso` | Almacenamiento local, solo si alguien te responde en el tablero | Recordar la última respuesta de la que te avisamos, para no repetir el aviso | Hasta que cierras sesión |
| `ta-web:tablero-intercambios-vuelta` | Almacenamiento de la pestaña, solo si abres los intercambios desde la lista del Ocre | Recordar el sitio exacto del que venías, para volver a él | Hasta que vuelves, cierras la pestaña o cierras sesión |
| `ta-web:tablero-intercambios-aviso` | Almacenamiento local, solo si hay algo nuevo en un intercambio tuyo | Recordar lo último de lo que te avisamos, para no repetir el aviso | Hasta que cierras sesión |
| `ta-web:juegos` | Almacenamiento local, solo si juegas | Recordar tu mejor partida de cada juego. No te identifica | Hasta que la borres |
| `ta-web:offline` | Almacenamiento local, solo si guardas guías sin conexión | Recordar qué guías tiene guardadas este dispositivo | Hasta que cierras sesión o las quitas |
| `ta-offline-pages-v1`, `ta-offline-assets-v1` | Caché del navegador, solo si guardas guías sin conexión | Guardar esas guías y sus imágenes, para leerlas sin conexión. No contienen datos de tu cuenta | Hasta que cierras sesión o las quitas |
| `ta-panel-nav-folds` | Almacenamiento local, solo para quienes editan en el panel | Recordar qué grupos del menú del panel dejaron plegados | Hasta que lo borren |
| `ta-web:entrar-correo` | Almacenamiento de la pestaña | Recordar a qué correo enviamos el enlace de verificación, para mostrarlo en la pantalla de espera | Hasta que cierras la pestaña |

Las cookies de sesión son estrictamente necesarias para el servicio que pides, así que no necesitan tu consentimiento. Las de preferencias también son necesarias para que el sitio se muestre como elegiste. Las cookies de publicidad sí necesitan tu consentimiento en el EEE, el Reino Unido y Suiza: te lo pide el mensaje de Google, y puedes cambiar tu elección cuando quieras desde el enlace de configuración de privacidad que Google muestra en la página. Cloudflare Turnstile puede usar sus propios mecanismos técnicos al mostrar el desafío del registro. Si no tienes cuenta, el sitio no crea ninguna cookie de sesión. Tienes el detalle de cada una en la [política de cookies](/politica-de-cookies).

## 9. Menores

Para crear una cuenta hay que tener **14 años o más**. Si eres menor de esa edad, pídele a tu madre, padre o tutor que lo gestione. Si descubrimos una cuenta de alguien menor de 14 años, la borramos. Si eres madre, padre o tutor y quieres que borremos datos de un menor, escríbenos.

En el tablero de anuncios y en los intercambios de almas se escriben miembros que no se conocen, y algunos pueden ser menores. Si alguien te incomoda o te pide datos personales, repórtalo y bloquéalo desde el menú de su mensaje.

## 10. Seguridad

Guardamos las claves como huella cifrada, comprobamos que no aparezcan en filtraciones conocidas, limitamos los intentos de acceso, cerramos todas las sesiones cuando cambias la clave y mantenemos copias de seguridad diarias. Ningún sistema es infalible. Si hubiera una brecha que te afecte, te lo diremos conforme a la ley.

## 11. Enlaces externos

El sitio enlaza a servicios de terceros, como Twitch, Kick, YouTube, Discord y Ko-fi, y los anuncios llevan a las páginas de cada anunciante. Al salir de nuestro sitio, rige la política de cada uno.

## 12. Cambios en esta política

Si cambiamos algo importante, lo avisaremos en el sitio o por correo a quienes tengan cuenta, antes de que el cambio se aplique. La fecha de arriba indica la última revisión.
