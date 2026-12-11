# Privacy policy: draft for Torre

**Status: approved by Torre on 2026-12-10.** Torre fills the placeholders below with his own data when he pastes the text into the page; they stay bracketed here because they are personal data that does not belong in the repository. A quick check by the gestor is still recommended (T0.2). It is written from what the code does today (accounts branch `feat/auth-3-correo-clave`, AGENTS.md, `docs/legacy/security.md`, `src/lib/monitoring/`, `src/lib/analytics/`). It is not legal advice.

Task LEGAL-1 of `cuentas-premium`. Target: the Payload page with slug `politica-de-privacidad`. Publish before beta testers give us their email. Everything below the horizontal rule is the page copy, in Spanish.

## Note for Torre

### What changes against the published policy

| Section | Before | Now |
|---|---|---|
| Data | «No sign-up, no forms, no payments» | Accounts with email and password, Google and Discord; cloud progress; Premium subscription |
| Database | Neon | Railway Postgres. Neon is no longer used since 2026-12-04 |
| Recipients | Railway, Neon, Cloudflare, Sentry, Google (YouTube) | Adds Resend (email), the payment platform (Polar or Paddle), Google and Discord (sign-in), Cloudflare Turnstile; drops Neon |
| Cookies | Generic | Table with each cookie and its purpose; session cookie only for members |
| Retention | Generic | Per data type, with open decisions |
| Rights | Write to the contact email | Same, with a one-month deadline, plus export and delete from the account once it exists (AUTH-11) |
| Minors | «Not aimed at minors» | Minimum age 14 to create an account |
| Admin panel | Same | Same |
| Sentry | «No visitor data» | Kept, and now says what is dropped |

### Placeholders to fill

- [ ] `[NOMBRE O RAZÓN SOCIAL DE TORRE]` and `[NIF/NIE]`
- [ ] `[DIRECCIÓN POSTAL]`
- [ ] `[CORREO DE CONTACTO]`
- [ ] `[FECHA DE PUBLICACIÓN]`
- [ ] The payment platform: the text says «Polar o Paddle» until it is decided
- [ ] Bracketed retention values in section 6: `[30 días]`, `[24 meses]`, `[7 días]`, `[X años]`, Umami's `[por decidir]`

### Open decisions

1. **Who the controller is.** The text assumes Torre, as holder of the payment account (S5). The Torre-Daniel agreement (T0.2) may make it joint control or a processor relationship. Ask the gestor.
2. **Deletion deadline after closing an account.** Not in the code. Proposal: delete the account at once and clear backups within 14 days (daily dumps are kept 14).
3. **Inactive accounts.** Proposal: notice and deletion after 24 months. No process does this today.
4. **Billing data retention.** The payment platform keeps it for tax law. Confirm the period with the gestor (in Spain usually 4 to 6 years).
5. **Sessions.** The code stores IP and user agent per session (30 days, rolling). Confirm that sign-out deletes the row (Better Auth does; recheck in AUTH-7).
6. **Rate-limit counters.** Stored with IP and route, with no purge defined. Decide when to purge (the text proposes 7 days).
7. **Server logs.** Railway and Cloudflare keep logs with the IP. We do not set those periods; check each provider before stating a number. The text gives none.
8. **Database region.** Railway region is `us-east4` (United States), so this is an international transfer. A European region would avoid it.
9. **Umami.** Confirm it does not store the raw IP (version and settings). The text only claims no cookies and no member identifier, which the code guarantees.
10. **Transfer framework.** Confirm per provider whether it is in the EU-US Data Privacy Framework or relies on standard contractual clauses. The text is general.
11. **Data protection officer.** Probably not required at this scale. Ask the gestor.
12. **Ko-fi.** Today it is only a link. If supporters get linked to accounts (PAY-7), add it.

### Claims not grounded in code

- Retention periods of Railway and Cloudflare logs.
- That Umami does not keep the raw IP (depends on its configuration).
- What Google, Discord, Resend and the payment platform do internally. The text only says what we send them.
- Session row deletion on sign-out and full account deletion: AUTH-11 does not exist yet.

---

# Política de privacidad

**Última actualización: [FECHA DE PUBLICACIÓN]**

Esta política explica qué datos trata Torrente Arcano cuando visitas torrentearcano.com, cuando creas una cuenta y cuando te suscribes a Premium. Está escrita para que se entienda sin conocimientos legales.

## 1. Quién es el responsable

- **Responsable:** [NOMBRE O RAZÓN SOCIAL DE TORRE], con NIF/NIE [NIF/NIE].
- **Dirección:** [DIRECCIÓN POSTAL].
- **Contacto:** [CORREO DE CONTACTO].
- **Sitio:** torrentearcano.com.

## 2. Qué datos tratamos

### Si solo visitas el sitio

Las guías, las checklists y el resto de páginas se pueden usar sin cuenta.

- **Datos técnicos de la conexión.** Tu IP, el navegador, el sistema y el idioma llegan a nuestros proveedores de alojamiento y de red al servirte la página. Los usamos para que el sitio funcione y para frenar abusos.
- **Estadísticas.** Usamos Umami, instalado por nosotros en nuestros propios servidores. Registra la página que ves (sin parámetros ni fragmentos), la página de origen, el idioma, el tamaño de pantalla y el título. No usa cookies, no te identifica entre visitas y no recibe nunca tu correo ni ningún identificador de cuenta.
- **Almacenamiento en tu navegador.** Guardamos tus preferencias y tu progreso en tu dispositivo (ver el apartado 8). Esos datos no salen de tu navegador mientras no tengas cuenta.
- **Vídeos de YouTube.** El reproductor no se carga hasta que pulsas reproducir, y se sirve desde `youtube-nocookie.com`. Desde ese momento, Google recibe los datos que reciba cualquier visita a YouTube.
- **Enlaces a Twitch, Kick, YouTube, Discord y Ko-fi.** Son enlaces. Al abrirlos, mandas tus datos a esos servicios, que tienen sus propias políticas.

### Si creas una cuenta

Guardamos en nuestra base de datos:

| Dato | Para qué |
|---|---|
| Nombre, correo y si el correo está verificado | Identificarte y escribirte |
| Foto de perfil (solo si entras con Google o Discord y el proveedor la envía) | Mostrarla en tu cuenta |
| Clave, solo en forma de huella cifrada (hash). Nunca la guardamos en claro | Entrar con correo y clave |
| Cuentas vinculadas (Google, Discord): identificador en ese servicio y los permisos y tokens que nos da | Entrar con ese servicio |
| Sesiones: identificador, fecha de creación y caducidad, tu IP y tu navegador | Mantenerte conectado y dejarte cerrar sesiones |
| Códigos de verificación y de cambio de clave o de correo, con su caducidad | Verificar el correo y recuperar la cuenta |
| Contadores de límite de uso (IP y ruta, o una huella cifrada de tu correo) | Frenar el abuso del registro y de los correos |
| Perfiles de personaje: nombre y, si lo eliges, la clase | Organizar tu progreso |
| Progreso: misiones, pasos, objetos y almas, con la fecha de cada cambio | Sincronizar tus checklists entre dispositivos |
| Estado de Premium: origen, plan, estado y fin del periodo pagado | Activar las funciones de Premium |

### Si te suscribes a Premium

El pago lo gestiona la plataforma de pago (Polar o Paddle), que actúa como vendedora y recauda los impuestos. **No recibimos ni guardamos los datos de tu tarjeta.** De la plataforma recibimos el identificador de la suscripción, el plan y su estado.

### Panel de administración

Quienes editan el contenido tienen un usuario con nombre, correo y clave cifrada. Es un acceso aparte del de los miembros.

### Errores técnicos

Usamos Sentry para saber cuándo falla algo en el servidor. Configuramos Sentry para que no reciba usuario, IP, cookies, cabeceras, cuerpos de peticiones ni parámetros de la dirección, y para que las rutas de cuentas, progreso y pagos no envíen contenido. Además, sustituimos cualquier texto con forma de correo por «[correo]» antes de enviarlo.

## 3. Para qué usamos los datos y con qué base legal

| Finalidad | Base legal (RGPD, art. 6) |
|---|---|
| Crear y mantener tu cuenta, sincronizar tu progreso, enviarte correos de verificación y de recuperación | Ejecución del servicio que pides (art. 6.1.b) |
| Gestionar tu suscripción Premium y su acceso | Ejecución del contrato (art. 6.1.b) |
| Conservar los datos de cobro que exige la ley fiscal | Obligación legal (art. 6.1.c) |
| Seguridad: límites de uso, protección contra bots, registro de sesiones, detección de errores | Interés legítimo en proteger el sitio y las cuentas (art. 6.1.f) |
| Estadísticas de visitas sin cookies | Interés legítimo en saber qué páginas sirven (art. 6.1.f) |
| Cargar el reproductor de YouTube | Tu consentimiento al pulsar reproducir (art. 6.1.a) |
| Entrar con Google o Discord | Tu consentimiento al elegir ese método (art. 6.1.a) |

No tomamos decisiones automatizadas que te afecten legalmente. No vendemos tus datos ni los usamos para publicidad.

## 4. Quién recibe tus datos

Trabajamos con estos proveedores, que tratan datos por nuestra cuenta o por la suya, según el caso.

| Proveedor | Para qué | Qué recibe |
|---|---|---|
| Railway | Alojamiento de la web, de la base de datos (cuentas, progreso, suscripción) y de Umami; copias de seguridad | Todo lo que guardamos en el apartado 2 |
| Cloudflare | Red, protección contra bots, alojamiento de imágenes y Turnstile (desafío anti-robots en el registro y en la recuperación de clave) | Tu IP y los datos técnicos de la conexión; el resultado del desafío |
| Resend | Envío de correos de verificación, recuperación y cambio de correo | Tu correo y el enlace del mensaje |
| Polar o Paddle (por decidir) | Cobro de Premium como vendedora | Los datos de pago que tú les das, tu correo y el identificador de tu cuenta en nuestro sitio |
| Sentry | Registro de errores del servidor | Datos técnicos del error, sin usuario ni IP |
| Google | Inicio de sesión con Google; YouTube si pulsas reproducir | Para el inicio de sesión, tu nombre, correo, foto y si el correo está verificado. YouTube, lo propio de una visita |
| Discord | Inicio de sesión con Discord | Tu identificador, nombre, correo y foto |

Umami y la base de datos son nuestros, aunque corren en servidores de Railway. Los servicios de pago, Google y Discord tienen sus propias políticas.

## 5. Transferencias internacionales

Nuestros servidores en Railway están en Estados Unidos, y varios proveedores (Cloudflare, Resend, Sentry, Google, Discord y la plataforma de pago) tratan datos fuera del Espacio Económico Europeo. Esas transferencias se amparan en las garantías que prevé el RGPD, como las cláusulas contractuales tipo de la Comisión Europea o la decisión de adecuación del Marco de Privacidad de Datos UE-EE. UU. cuando el proveedor está adherido. Puedes pedirnos más información en [CORREO DE CONTACTO].

## 6. Cuánto tiempo los conservamos

| Dato | Plazo |
|---|---|
| Datos de la cuenta, perfiles y progreso | Mientras tengas la cuenta. Si la cierras, los borramos en un máximo de **[30 días]** |
| Cuentas sin uso | Tras **[24 meses]** sin entrar, te avisamos por correo y las borramos |
| Sesiones | Hasta que cierras sesión o caducan (30 días desde tu último uso) |
| Códigos de verificación y recuperación | Hasta que caducan o se usan |
| Contadores de límite de uso | Un máximo de **[7 días]** |
| Datos de suscripción | Mientras dure la suscripción y **[X años]** después, por obligación fiscal |
| Copias de seguridad | Las 14 últimas copias diarias. Un dato borrado sale de las copias en un máximo de 14 días |
| Estadísticas de Umami | **[por decidir]**, sin identificar a nadie |
| Registros del servidor y de la red | Según los plazos de Railway y Cloudflare |
| Panel de administración | Mientras la persona edite el contenido |
| Preferencias y progreso del navegador | Hasta que los borres desde tu navegador |

Los plazos entre corchetes están pendientes de confirmar.

## 7. Tus derechos

Puedes pedirnos, siempre que se den las condiciones legales:

- **Acceso**: saber qué datos tuyos tenemos y recibir una copia.
- **Rectificación**: corregir datos inexactos.
- **Supresión**: que borremos tus datos.
- **Oposición** a los tratamientos basados en el interés legítimo.
- **Limitación**: que dejemos de usarlos mientras se resuelve una duda.
- **Portabilidad**: recibir tus datos en un formato que se pueda leer y reutilizar.
- **Retirar el consentimiento** cuando lo hayas dado, sin que afecte a lo tratado antes.

**Cómo ejercerlos.** Escribe a [CORREO DE CONTACTO] desde el correo de tu cuenta, para que podamos comprobar que eres tú. Respondemos en un máximo de un mes. Cuando estén disponibles las opciones de exportar y borrar la cuenta en tu página de cuenta, podrás hacerlo tú sin escribirnos. Hasta entonces, lo hacemos nosotros a mano.

**Reclamación.** Si crees que no tratamos bien tus datos, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es). Te agradeceremos que nos escribas antes, para intentar resolverlo.

## 8. Cookies y almacenamiento del navegador

No usamos cookies de publicidad ni de seguimiento. Estas son las que existen:

| Nombre | Dónde | Para qué | Duración |
|---|---|---|---|
| `ta-mode`, `ta-theme` | Cookie | Recordar tu modo claro u oscuro y tu tema, para que la página salga bien al cargar | 1 año |
| `ta-session` (con prefijo `__Secure-` en https) | Cookie, solo si inicias sesión | Mantener tu sesión. No es accesible desde scripts (HttpOnly) | 30 días, que se renuevan con el uso |
| `ta-session-data`, `ta-dont-remember` | Cookie, solo si inicias sesión | Apoyo de la sesión (copia breve para no consultar la base en cada página) | Hasta 5 minutos y la duración de la sesión |
| `ta-last-method` | Cookie, solo si inicias sesión | Recordar si entraste con tu correo, con Google o con Discord, para señalar ese botón la próxima vez. No te identifica | 1 año |
| `ta-web:progress` | Almacenamiento local | Tu progreso en las checklists | Hasta que lo borres |
| `ta-web:notice-closed`, `ta-web:backup-at` | Almacenamiento local | Recordar el aviso que cerraste y cuándo hiciste una copia de tu progreso | Hasta que los borres |

Las cookies de sesión son estrictamente necesarias para el servicio que pides, así que no necesitan tu consentimiento. Las de preferencias también son necesarias para que el sitio se muestre como elegiste. Cloudflare Turnstile puede usar sus propios mecanismos técnicos al mostrar el desafío del registro. Si no tienes cuenta, el sitio no crea ninguna cookie de sesión.

## 9. Menores

Para crear una cuenta hay que tener **14 años o más**. Si eres menor de esa edad, pídele a tu madre, padre o tutor que lo gestione. Si descubrimos una cuenta de alguien menor de 14 años, la borramos. Si eres madre, padre o tutor y quieres que borremos datos de un menor, escríbenos.

## 10. Seguridad

Guardamos las claves como huella cifrada, comprobamos que no aparezcan en filtraciones conocidas, limitamos los intentos de acceso, cerramos todas las sesiones cuando cambias la clave y mantenemos copias de seguridad diarias. Ningún sistema es infalible. Si hubiera una brecha que te afecte, te lo diremos conforme a la ley.

## 11. Enlaces externos

El sitio enlaza a servicios de terceros, como Twitch, Kick, YouTube, Discord y Ko-fi. Al salir de nuestro sitio, rige la política de cada uno.

## 12. Cambios en esta política

Si cambiamos algo importante, lo avisaremos en el sitio o por correo a quienes tengan cuenta, antes de que el cambio se aplique. La fecha de arriba indica la última revisión.
