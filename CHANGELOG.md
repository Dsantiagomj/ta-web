# Cambios

Los cambios técnicos de ta-web, por versión. Las fechas son las de cada release, en hora de Colombia. Los releases y su lista completa de PR están en [GitHub](https://github.com/Dsantiagomj/ta-web/releases).

Este archivo se pone al día al preparar un release, con `pnpm changelog <versión>`. Un PR normal no lo toca.

## Sin publicar

## v1.40.2 (2027-01-02)

Un release parcial sobre v1.40.1, desde la rama `release/v1.40.2`. El rediseño que ya está en `main` espera al 2.0.

### Nuevo

- **Premium con Ko-fi:** una donación mayor da más tiempo: 4 euros, 30 días; 10 euros, 90 días; 19 euros, 180 días, y 36 euros, 365 días. Los importes están en `SUPPORT_TIERS`. Dos migraciones: la columna `days` de `member_support_payment` y el texto de los términos. Al quitar una donación devuelta solo se van los días que le quedaban ([#936](https://github.com/Dsantiagomj/ta-web/pull/936)).

### Arreglos

- **Progreso:** cambiar de personaje ya no se bloquea cuando el navegador guarda progreso sin importar: se aparta lo que falta en la cuenta ([#934](https://github.com/Dsantiagomj/ta-web/pull/934)).
- **Mi equipo:** una misión desmarcada no vuelve a salir hecha en otro personaje, y «Deshacer» devuelve la misión que cada uno tenía a medias ([#934](https://github.com/Dsantiagomj/ta-web/pull/934)).
- **Novedades:** la nota de la etiqueta Premium ya no dice que está por abrir.

### Interno

- **Dependencias:** `glob` 15.0.21, `minimatch` 11.0.33, `ws` 8.23.4 y `js-yaml` 4.3.3 cierran los avisos de `pnpm audit`, todos en paquetes que no usa la web en producción ([#935](https://github.com/Dsantiagomj/ta-web/pull/935)).
- **Umami:** copia diaria de su base, con catorce días guardados y aviso a Sentry si falla ([#937](https://github.com/Dsantiagomj/ta-web/pull/937)).

## v1.40.1 (2026-12-30)

Un release parcial sobre v1.40.0, desde la rama `release/v1.40.1`. El rediseño que ya está en `main` espera al 2.0.

### Arreglos

- **Premium con Ko-fi:** el mínimo que da 30 días de Premium es de 4 euros, el que pone Torre en Ko-fi, y no 3,99 dólares o euros. Lo dicen Suscripción, `/premium`, el panel y los términos, con su migración. Un pago en otra moneda, también en dólares, espera en «Apoyos sin cuenta» ([#921](https://github.com/Dsantiagomj/ta-web/pull/921)).

## v1.40.0 (2026-12-30)

Un release parcial: funciones, datos y arreglos salen de la rama `release/v1.40.0`. El rediseño que ya está en `main` espera al 2.0.

### Nuevo

- **Checklists:** lo hecho en una checklist sale en las demás solo con Premium. Sin él, cada una guarda lo suyo en `ta-web:progress`, con la clave `<checklist>:<misión>`, desde la fecha de `SHARED_FOR_ALL_UNTIL` (30 de diciembre de 2026, 22:00 UTC). Lo marcado hasta entonces, o mientras se tuvo Premium, sigue hecho en todas ([#869](https://github.com/Dsantiagomj/ta-web/pull/869), [#912](https://github.com/Dsantiagomj/ta-web/pull/912)).
- **Premium con Ko-fi:** una donación desde 3,99 dólares o euros da 30 días de Premium. El aviso llega a `POST /api/apoyos/kofi` y se une a la cuenta por el código de Suscripción o por el correo. Dos migraciones: la tabla `member_support` y los textos legales. Queda apagado hasta que el servidor tenga `KOFI_WEBHOOK_TOKEN` ([#910](https://github.com/Dsantiagomj/ta-web/pull/910)).
- **Guías de misión:** con Premium, «Marcar como hecha» está también en la cabecera, en tablet y computador ([#909](https://github.com/Dsantiagomj/ta-web/pull/909)).
- **Guías de misión:** la cabecera dice «Diaria» o «Semanal». El dato es `quests.repeats`, con su migración, y llega con el siguiente refresco del juego ([#853](https://github.com/Dsantiagomj/ta-web/pull/853)).

### Mejoras

- **Peso:** una página con sesión baja menos JavaScript. Lo que solo usa Premium, los textos de «Encima del juego» y la clave de los pliegues del panel ya no viajan con ella ([#872](https://github.com/Dsantiagomj/ta-web/pull/872), [#891](https://github.com/Dsantiagomj/ta-web/pull/891), [#913](https://github.com/Dsantiagomj/ta-web/pull/913)).
- **Textos legales:** los términos, la privacidad y las cookies explican las donaciones y lo que cada checklist guarda aparte ([#869](https://github.com/Dsantiagomj/ta-web/pull/869), [#910](https://github.com/Dsantiagomj/ta-web/pull/910)).

### Arreglos

- **Safari:** esconder filas en una lista larga ya no congela la página. La causa era una regla `:has` que miraba `hidden` desde `body` ([#911](https://github.com/Dsantiagomj/ta-web/pull/911)).
- **Dofus Plateado:** «Misión de clase» se puede marcar y cuenta ([#907](https://github.com/Dsantiagomj/ta-web/pull/907)).
- **Guías de misión:** las notas de «Lucha» en «Necesitarás» llevan el icono de combate ([#874](https://github.com/Dsantiagomj/ta-web/pull/874)).
- **Guías de misión:** ni el hueco de tu nota ni «Encima del juego» mueven la página al llegar ([a7b25d1](https://github.com/Dsantiagomj/ta-web/commit/a7b25d168f9263a42696394983842cd4af343a4e)).

## v1.39.0 (2026-12-29)

Un release parcial: el Almanax sale de la rama `release/v1.39.0`. El resto de lo que ya está en `main` espera al siguiente.

### Nuevo

- **Almanax:** la página `/almanax`, con el bonus y la ofrenda de hoy, cuánto falta para que cambien y el calendario. El día es el de París, cada día tiene su enlace y su ofrenda se copia sin abrirlo. Los meses se piden de uno en uno a `GET /api/almanax/<mes>` ([#831](https://github.com/Dsantiagomj/ta-web/pull/831), [#833](https://github.com/Dsantiagomj/ta-web/pull/833)).
- **Almanax:** un buscador de bonus por mazmorra, oficio, objeto o tipo, que descarga los días encontrados como archivo de calendario ([#831](https://github.com/Dsantiagomj/ta-web/pull/831)).
- **Almanax:** la lista de ofrendas suma lo que piden los días elegidos, para un personaje, un servidor u otra cantidad. Lo elegido se guarda en el navegador y se borra al cerrar sesión ([#832](https://github.com/Dsantiagomj/ta-web/pull/832)).
- **Almanax:** todo es gratis, con cuenta o sin ella. Solo «Encima del juego», que abre la lista en su ventana, pide Premium ([#848](https://github.com/Dsantiagomj/ta-web/pull/848)).
- **Navegación:** «Almanax» es una sección del menú, con enlace directo. Dos migraciones la añaden a lo que ya estaba guardado en el panel ([#834](https://github.com/Dsantiagomj/ta-web/pull/834)).
- **Datos del juego:** el refresco semanal trae los días del Almanax, un año por delante, a la colección `almanax-days`, y los iconos de sus ofrendas ([#830](https://github.com/Dsantiagomj/ta-web/pull/830)).

### Mejoras

- **Textos legales:** privacidad y cookies explican qué guarda la lista de ofrendas en el navegador ([#832](https://github.com/Dsantiagomj/ta-web/pull/832), [#848](https://github.com/Dsantiagomj/ta-web/pull/848)).

### Arreglos

- **Almanax:** «Traer ahora» y una corrección de Torre se ven al momento, y un día sin datos lo dice en vez de ofrecer otro intento ([#863](https://github.com/Dsantiagomj/ta-web/pull/863)).
- **Menú del móvil:** al cerrar una sección alta, el botón pulsado vuelve a la vista en vez de quedar cortado arriba ([#834](https://github.com/Dsantiagomj/ta-web/pull/834)).

### Interno

- **Release:** un release puede salir de la rama `release/v<versión>` con solo una parte de `main`. El CI corre en ella y `release.yml` rechaza la rama de otra versión ([#862](https://github.com/Dsantiagomj/ta-web/pull/862)).

## v1.38.1 (2026-12-28)

### Arreglos

- **Checklist del Ocre:** pulsar «Por región» antes de que la página sepa que la cuenta tiene Premium abre la vista en cuanto llega, sin tener que pulsar otra vez ([#827](https://github.com/Dsantiagomj/ta-web/pull/827)).

### Interno

- **CI:** un cambio que solo toca documentación corre también las pruebas unitarias, porque algunas leen esos archivos ([#828](https://github.com/Dsantiagomj/ta-web/pull/828)).

## v1.38.0 (2026-12-28)

### Nuevo

- **Encima del juego:** la checklist del Dofus Ocre se abre en su propia ventana, con las almas por etapa o por región, la casilla y el contador de repetidas, el buscador y los mismos filtros que la página. Pulsa los controles de la página, así que el personaje, la sincronización y lo guardado no cambian ([#821](https://github.com/Dsantiagomj/ta-web/pull/821)).
- **Encima del juego:** una lupa busca otra guía desde la ventana, con la misma búsqueda que la cabecera. En la de una guía se abre en la misma ventana, y en la de una checklist, encima, con «Volver a la checklist» ([#818](https://github.com/Dsantiagomj/ta-web/pull/818), [#822](https://github.com/Dsantiagomj/ta-web/pull/822)).
- **Panel:** «Cuentas por dispositivo» dice la última visita de cada cuenta, calculada igual que en «Cuentas de la web» ([#819](https://github.com/Dsantiagomj/ta-web/pull/819)).

### Mejoras

- **Checklist del Ocre:** la vista «Por región» pasa a ser de Premium y sale del HTML de la página. Con Premium se pide a `GET /api/regiones/<slug>` al elegirla; sin Premium, el botón lleva un candado y la lista sigue por etapa ([#820](https://github.com/Dsantiagomj/ta-web/pull/820), [#822](https://github.com/Dsantiagomj/ta-web/pull/822)).

### Arreglos

- **Encima del juego:** al volver a una guía anterior, la ventana la abre en el paso en que se dejó, no en el último ([#818](https://github.com/Dsantiagomj/ta-web/pull/818)).

### Interno

- **Release:** el CI de cada commit de `main` corre sin esperar al anterior, Railway no repite la comprobación de tipos que ya hizo el CI y la tarea `game-data` se despliega a la vez que el smoke ([#823](https://github.com/Dsantiagomj/ta-web/pull/823)).
- **CI:** un cambio que solo toca el changelog y las novedades corre lint, tipos, unitarias, build y las E2E de `/novedades`. El release exige que todo el código haya pasado el CI completo ([#824](https://github.com/Dsantiagomj/ta-web/pull/824)).
- **Pruebas:** la de la espera del panel del grupo ya no se cuelga a ratos, y el índice del buscador no pasa de una prueba a otra ([#822](https://github.com/Dsantiagomj/ta-web/pull/822)).

## v1.37.0 (2026-12-28)

### Nuevo

- **Encima del juego:** en el último paso, la ventana de una guía enseña la siguiente misión del logro y sigue con ella sin cerrarse, en el paso guardado del personaje activo. La misión que se termina se marca hecha desde ahí ([#815](https://github.com/Dsantiagomj/ta-web/pull/815), [#817](https://github.com/Dsantiagomj/ta-web/pull/817)).
- **Checklists:** «Reiniciar el progreso» borra por defecto solo la checklist abierta, y con la casilla «Borrar absolutamente todo el progreso», todo lo del personaje: checklists, misiones, objetos y almas ([#813](https://github.com/Dsantiagomj/ta-web/pull/813)).

### Mejoras

- **Checklists:** el aviso del reinicio dice cuántas misiones siguen hechas por haberse terminado fuera de esa checklist, y un personaje de solo lectura ve el motivo en vez del diálogo ([#813](https://github.com/Dsantiagomj/ta-web/pull/813)).
- **Despliegues:** la versión nueva prepara su caché antes de recibir visitas: `/api/health` responde 503 hasta que acaba, un minuto como mucho, y mientras tanto atiende la anterior ([#814](https://github.com/Dsantiagomj/ta-web/pull/814)).

### Arreglos

- **Caché:** con la caché vacía, las visitas que piden lo mismo comparten una sola lectura, y se leen tres documentos a la vez como mucho. Antes cada visita lanzaba la suya, y un reinicio dejaba el sitio sin responder unos minutos ([#814](https://github.com/Dsantiagomj/ta-web/pull/814)).
- **Caché:** las páginas y `/api` comparten la misma copia de cada checklist, que antes se leía y se guardaba dos veces ([#814](https://github.com/Dsantiagomj/ta-web/pull/814)).
- **Checklists:** restaurar una copia de seguridad se guarda con la hora actual, así que un reinicio anterior ya no la deshace ([#813](https://github.com/Dsantiagomj/ta-web/pull/813)).

## v1.36.1 (2026-12-28)

### Arreglos

- **Encima del juego:** la ventana de una guía recuerda el paso de cada personaje. Antes lo guardaba por guía, y una misión acabada con un personaje se abría en el último paso con los demás. Si se cambia de personaje con la ventana abierta, va al paso del nuevo ([#811](https://github.com/Dsantiagomj/ta-web/pull/811)).

## v1.36.0 (2026-12-27)

### Nuevo

- **Checklists:** «Necesitarás» sale de las guías publicadas de las misiones de cada paso, y el paso guarda solo las excepciones: cantidad, paso, nota, opciones, objetos añadidos u ocultos. Va con un interruptor por checklist (`needsFromGuides`), que una migración deja apagado en las que ya existen. En el panel, «Necesitarás» enseña lo que pide cada misión del paso ([#807](https://github.com/Dsantiagomj/ta-web/pull/807)).
- **Checklists:** un Dofus que da un paso anterior sale marcado al completar ese paso, con «Lo consigues en el paso N». Se deduce del progreso, sin guardar nada ([#807](https://github.com/Dsantiagomj/ta-web/pull/807)).
- **Datos del juego:** el refresco semanal lee la versión más nueva y completa que publica dofusdude, y se para antes de guardar si trae bastante menos de lo que ya hay. Los iconos y los mapas de cada zona salen de esa misma versión ([#795](https://github.com/Dsantiagomj/ta-web/pull/795), [#796](https://github.com/Dsantiagomj/ta-web/pull/796), [#798](https://github.com/Dsantiagomj/ta-web/pull/798), [#799](https://github.com/Dsantiagomj/ta-web/pull/799), [#801](https://github.com/Dsantiagomj/ta-web/pull/801)).

### Mejoras

- **Panel:** el selector de objetos busca en nuestro catálogo, y los textos hablan de los datos «del juego» ([#800](https://github.com/Dsantiagomj/ta-web/pull/800), [#805](https://github.com/Dsantiagomj/ta-web/pull/805)).
- **Sitio:** el pie dice de dónde salen los datos y los iconos del juego ([#805](https://github.com/Dsantiagomj/ta-web/pull/805)).

### Arreglos

- **Checklists:** «Pendientes» ya no enseña los pasos hechos al abrir con un paso en la dirección ([#794](https://github.com/Dsantiagomj/ta-web/pull/794)).
- **Checklists, logros y Planificador:** la cuerda de escalada no se gasta y cuenta una sola vez en los totales; las cantidades opcionales no suman cuando comparten fila con las obligatorias ([#807](https://github.com/Dsantiagomj/ta-web/pull/807)).
- **Panel:** una imagen dentro del texto de una guía ya no se borra sin avisar ([#806](https://github.com/Dsantiagomj/ta-web/pull/806)).
- **Datos del juego:** `pnpm zones:backgrounds` descarga la tabla de mapas una vez por pasada, y `pnpm media:old-icons` se niega a borrar en una base remota sin su almacenamiento configurado ([#808](https://github.com/Dsantiagomj/ta-web/pull/808)).

### Interno

- **Juegos:** `pnpm games:images` lee las tablas y los dibujos de dofusdude ([#803](https://github.com/Dsantiagomj/ta-web/pull/803)).
- **Media:** `pnpm media:old-icons` cuenta los iconos antiguos que ya no usa nada y, con `--apply`, borra los sustituidos hace más de 30 días. Se lanza a mano ([#804](https://github.com/Dsantiagomj/ta-web/pull/804)).

## v1.35.0 (2026-12-27)

### Nuevo

- **Importar desde Dofus** (Premium): `/cuenta/importar` lee capturas de las ventanas de Misiones y de Logros y marca las misiones terminadas en el personaje elegido. La lectura se hace en el navegador, con tesseract.js servido desde nuestro dominio (`public/lector/`), y las imágenes no se suben. Antes de guardar se revisa lo encontrado; guardar es una importación más, así que no toca lo ya hecho y se deshace desde Cuenta › Personajes ([#783](https://github.com/Dsantiagomj/ta-web/pull/783), [#784](https://github.com/Dsantiagomj/ta-web/pull/784), [#785](https://github.com/Dsantiagomj/ta-web/pull/785)).
- **Importar desde Dofus:** se ofrece a las cuentas con Premium tras crear el primer personaje, queda siempre en Cuenta › Personajes y sale en `/premium`. La bienvenida ya no se queda en una columna estrecha en pantallas muy anchas ([#786](https://github.com/Dsantiagomj/ta-web/pull/786)).
- **Encima del juego:** un botón encoge la ventana hasta su cabecera y la devuelve al alto que tenía, en guías y checklists ([#787](https://github.com/Dsantiagomj/ta-web/pull/787)).
- **Panel:** cada paso de una checklist tiene un «Título del paso» opcional, y «Así se verá» enseña el título real. Una migración añade la columna `title`, vacía, a los pasos y a sus versiones ([#789](https://github.com/Dsantiagomj/ta-web/pull/789)).

### Arreglos

- **Guías:** una nota de Necesitarás con la cantidad en «X» mayúscula («1 X Polvos mágicos») sale como su objeto, con icono y copia ([#788](https://github.com/Dsantiagomj/ta-web/pull/788)).
- **Importar desde Dofus:** al entrar con la sesión caducada se conservan el personaje y el destino, y las misiones desmarcadas o dudosas ya no salen de más ni se quedan marcadas tras un reintento, que sigue en la misma importación aunque caduque la sesión ([#791](https://github.com/Dsantiagomj/ta-web/pull/791), [#792](https://github.com/Dsantiagomj/ta-web/pull/792), [#793](https://github.com/Dsantiagomj/ta-web/pull/793)).

## v1.34.0 (2026-12-26)

### Nuevo

- **Checklists:** un panel «Ajustes de la checklist», gratis y el mismo para todas: qué paso se abre, qué pasa al completar uno, mostrar u ocultar los pasos hechos (los filtros Todos y Pendientes ahora se recuerdan), cada paso completo o compacto y el tamaño de la letra. Una checklist empezada abre en el siguiente paso por hacer; una dirección con `#paso-N` sigue mandando ([#774](https://github.com/Dsantiagomj/ta-web/pull/774), [#780](https://github.com/Dsantiagomj/ta-web/pull/780)).
- **Checklists:** dentro de cada paso se pueden ocultar los objetos que ya tienes, las misiones opcionales y las almas del Dofus Ocre, y plegar las misiones hechas. El paso avisa de lo oculto con un botón «Mostrar» ([#775](https://github.com/Dsantiagomj/ta-web/pull/775)).
- **Dofus Ocre:** «Ocultar las que tengo» se recuerda al recargar la página ([#777](https://github.com/Dsantiagomj/ta-web/pull/777)).
- **Legal:** una migración añade `ta-web:checklist-settings`, donde se guardan esos ajustes en el navegador, a la política de privacidad y a la de cookies ([#778](https://github.com/Dsantiagomj/ta-web/pull/778)), y otra corrige su fila: también la escriben el filtro de pasos y «Ocultar las que tengo» del Dofus Ocre, y dura hasta que la borres o cierres sesión ([#781](https://github.com/Dsantiagomj/ta-web/pull/781)).

### Arreglos

- **Checklists:** en el móvil, el banner del paso recupera su fondo y su borde en la hoja ([#773](https://github.com/Dsantiagomj/ta-web/pull/773)).

### Interno

- **Checklists:** los ajustes de dentro del paso se descargan solo al usarlos, y los textos que la isla no usa ya no bajan al navegador ([#774](https://github.com/Dsantiagomj/ta-web/pull/774), [#775](https://github.com/Dsantiagomj/ta-web/pull/775)).

## v1.33.1 (2026-12-26)

### Mejoras

- **Caché:** las páginas guardadas, las tarjetas para compartir y la caché de datos viven en la memoria del proceso, comprimidas con zstd y con un tope de 192 MB, y ya no se escriben en `.next` ([#762](https://github.com/Dsantiagomj/ta-web/pull/762)).

### Arreglos

- **Caché:** si se publica mientras se genera una página, la versión anterior ya no se queda guardada hasta un día ([#762](https://github.com/Dsantiagomj/ta-web/pull/762)).

## v1.33.0 (2026-12-26)

### Nuevo

- **Encima del juego:** un engranaje con los ajustes de la ventana, que son capturas, tamaño de letra, modo y qué hace «Hecha». Se guardan en el navegador (`ta-encima-ajustes`), y una migración lo añade a la política de privacidad y a la de cookies ([#765](https://github.com/Dsantiagomj/ta-web/pull/765), [#769](https://github.com/Dsantiagomj/ta-web/pull/769)).
- **Encima del juego:** el último paso de la guía marca la misión como hecha, igual que el botón de la página ([#766](https://github.com/Dsantiagomj/ta-web/pull/766)).
- **Encima del juego:** en las checklists se ve «Necesitarás», el del paso y el de cada misión ([#768](https://github.com/Dsantiagomj/ta-web/pull/768), [#770](https://github.com/Dsantiagomj/ta-web/pull/770)).
- **Buscadores:** el Planificador, el Tablero y el Intercambio dejan de llevar `noindex` y entran en el sitemap ([#760](https://github.com/Dsantiagomj/ta-web/pull/760)).

### Arreglos

- **Versiones:** al volver a una pestaña tras una hora o más, la página pregunta a `/api/health` qué versión hay y se recarga si es otra. No lo hace con algo escrito, un formulario tocado, algo abierto o una partida ([#757](https://github.com/Dsantiagomj/ta-web/pull/757)), ni con la ventana «Encima del juego» abierta en un navegador sin Picture-in-Picture ([#764](https://github.com/Dsantiagomj/ta-web/pull/764)).
- **Caché:** la misma consulta escrita de otra forma va a la dirección ya guardada en la CDN ([#758](https://github.com/Dsantiagomj/ta-web/pull/758)).
- **Entrar y Crear cuenta:** el botón flotante de Ko-fi no sale en esas páginas. En `/premium`, el enlace al Discord va subrayado ([#761](https://github.com/Dsantiagomj/ta-web/pull/761)).
- **Reportes:** en los comentarios y el tablero, los de una cuenta bloqueada por el panel se guardan y se ven en su cola, pero no suman para ocultar ([#763](https://github.com/Dsantiagomj/ta-web/pull/763)).
- **Iconos:** `/favicon.ico` y `/apple-touch-icon*.png` responden también en su dirección de siempre ([#759](https://github.com/Dsantiagomj/ta-web/pull/759)).

### Interno

- **Datos:** una migración borra la tabla `member_step_note`, que ya no se usaba ([#756](https://github.com/Dsantiagomj/ta-web/pull/756)).
- **Mi cuenta:** la sesión se lee una sola vez por página ([#759](https://github.com/Dsantiagomj/ta-web/pull/759)).
- **CI:** cada job tiene un tope de tiempo ([#759](https://github.com/Dsantiagomj/ta-web/pull/759)).

## v1.32.1 (2026-12-26)

### Arreglos

- **Encima del juego:** la ventana responde con «Necesitarás» abierto, y sin «Necesitarás» el paso la llena entera ([#753](https://github.com/Dsantiagomj/ta-web/pull/753)).
- **Checklists:** una fila que vale con varias misiones enlaza la guía publicada que se llama como ella, como «Misión de clase» ([#753](https://github.com/Dsantiagomj/ta-web/pull/753)).
- **Portada:** las tarjetas llenan sus filas con cualquier combinación de secciones ([#750](https://github.com/Dsantiagomj/ta-web/pull/750)).
- **Pie:** «Comunidad» es un título como «Explorar» ([#750](https://github.com/Dsantiagomj/ta-web/pull/750)).

### Interno

- **Railway:** la versión de Node sale solo de `.nvmrc` ([#751](https://github.com/Dsantiagomj/ta-web/pull/751)).
- **Formularios:** una prueba impide acciones de servidor en los formularios de las páginas públicas ([#752](https://github.com/Dsantiagomj/ta-web/pull/752)).
- **Caché:** `/buscar` se compara por su contenido, y dos pruebas comprueban que lo publicado se ve en la siguiente visita ([#754](https://github.com/Dsantiagomj/ta-web/pull/754)).

## v1.32.0 (2026-12-25)

### Nuevo

- **Premium (`/premium`):** mientras dura el regalo de Navidad, la primera tarjeta depende de quién mira: crear la cuenta sin sesión, la fecha del regalo con Premium ([#705](https://github.com/Dsantiagomj/ta-web/pull/705)).
- **Comentarios:** para comentar hace falta un personaje y se firma con su nombre. Sin personaje, `POST /api/comentarios` responde 409 `character_required`, y los comentarios anteriores se firman «Miembro» ([#721](https://github.com/Dsantiagomj/ta-web/pull/721)).
- **Buscar** encuentra también las páginas propias de la web, y Entrar y Crear cuenta dicen a dónde se vuelve, desde una lista cerrada de destinos ([#716](https://github.com/Dsantiagomj/ta-web/pull/716)). Lo de las cuentas se busca solo cuando están abiertas a todos ([#735](https://github.com/Dsantiagomj/ta-web/pull/735)).
- **Comunidad:** sin cuenta, `/tablero` e `/intercambios` explican qué son, con un ejemplo inventado, en vez de mandar a Entrar ([#737](https://github.com/Dsantiagomj/ta-web/pull/737)).
- **Planificador:** sin Premium se ven los Dofus y una ruta de ejemplo, sin descargar el planificador entero ([#738](https://github.com/Dsantiagomj/ta-web/pull/738)).
- **Mi cuenta:** `/cuenta` abre en «Resumen», con lo que espera respuesta y lo último de cada sección, hecho en el servidor y sin JavaScript nuevo. Perfil pasa a `/cuenta/perfil` ([#740](https://github.com/Dsantiagomj/ta-web/pull/740)).
- **Navegación:** la cabecera, la hoja del móvil y el pie llevan los mismos sitios, con Checklists y Comunidad. Dos migraciones añaden «Comunidad» a la sección «Navegación» del panel ([#736](https://github.com/Dsantiagomj/ta-web/pull/736)).
- **Menú de cuenta:** va por grupos y dice con palabras lo que espera respuesta ([#739](https://github.com/Dsantiagomj/ta-web/pull/739)).
- **Portada:** tarjetas de Planificador, Juegos y Comunidad en lugar de las apagadas, y el texto del buscador de la cabecera ya no sale cortado ([#746](https://github.com/Dsantiagomj/ta-web/pull/746)).

### Mejoras

- **Datos:** los objetos se buscan por nombre con dos índices de expresión de `items_locales`, con los mismos resultados ([#707](https://github.com/Dsantiagomj/ta-web/pull/707)).
- **Guías:** la entrada de cada guía en la caché lleva solo lo que pinta, y ninguna pasa del límite de 2 MB de Next ([#711](https://github.com/Dsantiagomj/ta-web/pull/711)).
- **API:** una ruta pública pedida con un parámetro que no lee responde 307 a la dirección ya guardada en la CDN ([#715](https://github.com/Dsantiagomj/ta-web/pull/715)).
- **Cuentas:** las sesiones vencidas y los avisos de cierre de más de 30 días se borran solos ([#712](https://github.com/Dsantiagomj/ta-web/pull/712)), y las claves de Google y Discord se guardan cifradas ([#717](https://github.com/Dsantiagomj/ta-web/pull/717)).
- **Textos:** `/premium` dice qué es gratis en el tablero, los intercambios y los juegos, `/compacto/<guía>` sin Premium lleva a la guía completa y la checklist del Ocre tiene su propio título ([#722](https://github.com/Dsantiagomj/ta-web/pull/722)).
- **Guías guardadas:** `/api/me` dice si una guía guardada cambió, y la lista se pide solo donde hace falta ([#731](https://github.com/Dsantiagomj/ta-web/pull/731)).

### Arreglos

- **Comunidad:** comentarios, tablero y conversaciones siguen la misma regla de cuenta bloqueada que los intercambios ([#709](https://github.com/Dsantiagomj/ta-web/pull/709)).
- **Entrar:** un regreso de Google o Discord sin estado válido lleva a `/entrar` ([#710](https://github.com/Dsantiagomj/ta-web/pull/710)), y un Discord sin correo tiene su propio aviso ([#714](https://github.com/Dsantiagomj/ta-web/pull/714)).
- **Navegación:** los botones del panel de Dofus y «Buscar» quedan siempre a la vista ([#713](https://github.com/Dsantiagomj/ta-web/pull/713)).
- **Accesibilidad:** «Saltar al contenido» llega al contenido en todas las páginas ([#708](https://github.com/Dsantiagomj/ta-web/pull/708)).
- **Premium:** las columnas de la tabla empiezan en el mismo sitio en cada fila, también a 320 px ([#728](https://github.com/Dsantiagomj/ta-web/pull/728)).
- **CSP:** las páginas con anuncios no mandan avisos a Sentry; lo que se bloquea no cambia ([#706](https://github.com/Dsantiagomj/ta-web/pull/706)).
- **Datos:** todo fallo del refresco semanal se avisa a Sentry, también antes de arrancar ([#730](https://github.com/Dsantiagomj/ta-web/pull/730)).
- **Redirecciones:** `/subscribe` lleva a `/premium` ([#729](https://github.com/Dsantiagomj/ta-web/pull/729)).
- **Comunidad:** en la beta cerrada de las cuentas, `/tablero` e `/intercambios` llevan a `/entrar` y no invitan a crear una cuenta ([#742](https://github.com/Dsantiagomj/ta-web/pull/742)).
- **Mi cuenta:** el Resumen abre aunque no se pueda leer la imagen de una fila, y el fallo va a Sentry ([#744](https://github.com/Dsantiagomj/ta-web/pull/744)).
- **Planificador:** el menú y las guías de Dofus solo lo enlazan con las cuentas abiertas a todos ([#748](https://github.com/Dsantiagomj/ta-web/pull/748)).
- **Cuentas:** los formularios responden cuando la página está lista y conservan lo escrito antes ([#747](https://github.com/Dsantiagomj/ta-web/pull/747)).

### Interno

- **Dependencias:** Next 16.5.3 y sharp 0.35.6 ([#718](https://github.com/Dsantiagomj/ta-web/pull/718)), Payload 3.97.0, con Node 24.22.3 como mínimo y una migración que solo cambia nombres de claves externas ([#719](https://github.com/Dsantiagomj/ta-web/pull/719)), better-auth 1.7.32 y Sentry 11.29.0 ([#720](https://github.com/Dsantiagomj/ta-web/pull/720)), y la configuración de Renovate, con actualizaciones agrupadas ([#725](https://github.com/Dsantiagomj/ta-web/pull/725)).
- **Migraciones:** el repositorio guarda solo la foto más nueva del esquema ([#723](https://github.com/Dsantiagomj/ta-web/pull/723)).
- **CI:** Next se compila una sola vez y las E2E se reparten por lo que tardan ([#724](https://github.com/Dsantiagomj/ta-web/pull/724)). La subida de `media` se prueba también por la API de S3 ([#734](https://github.com/Dsantiagomj/ta-web/pull/734)).
- **Documentación:** la analítica, el límite de la API y la protección de secretos ([#704](https://github.com/Dsantiagomj/ta-web/pull/704)); `AGENTS.md` y `DESIGN.md`, más cortos, con el detalle en `docs/agents` ([#726](https://github.com/Dsantiagomj/ta-web/pull/726)).
- **Conversaciones:** comentarios, tablero e intercambios comparten la base de las colas de moderación, de leer y de reportar ([#732](https://github.com/Dsantiagomj/ta-web/pull/732)).
- **Payload:** GraphQL queda apagado, porque nada lo usa. La copia diaria de la base usa una imagen fijada, que se aplica en Railway a mano ([#727](https://github.com/Dsantiagomj/ta-web/pull/727)).
- **Importador:** se retira el de la web anterior, con sus pruebas y su trabajo de CI ([#733](https://github.com/Dsantiagomj/ta-web/pull/733)).
- **Pruebas:** la del panel de grupo de las checklists espera a la descarga, no a un tiempo fijo ([#741](https://github.com/Dsantiagomj/ta-web/pull/741)).
- **Pruebas:** las IP de prueba del registro no se repiten, y si se rechaza uno se ve por qué ([#743](https://github.com/Dsantiagomj/ta-web/pull/743)).

## v1.31.0 (2026-12-24)

### Nuevo

- **Juegos (`/juegos`):** «Adivina el mapa» y «Adivina el monstruo» ([#699](https://github.com/Dsantiagomj/ta-web/pull/699)). El servidor elige las rondas y pone los puntos, y la partida libre va en un token cifrado, sin guardar nada ([#698](https://github.com/Dsantiagomj/ta-web/pull/698)). «Juegos» entra en la cabecera, el menú de móvil, el pie y el sitemap, y es una sección más de «Navegación» en el panel ([#700](https://github.com/Dsantiagomj/ta-web/pull/700)).
- **Reto del día y clasificación:** el reto pide cuenta, se guarda en `member_game` y es lo único que puntúa. La clasificación de cada juego suma los retos del mes, es pública y enseña el personaje principal ([#702](https://github.com/Dsantiagomj/ta-web/pull/702)). Los retos salen en «Descargar mis datos», y la privacidad y las cookies lo cuentan desde esta versión ([#700](https://github.com/Dsantiagomj/ta-web/pull/700)).

### Mejoras

- Con «Juegos» en la cabecera, la búsqueda queda en el centro exacto desde 1600 px; antes, desde 1366 px ([#700](https://github.com/Dsantiagomj/ta-web/pull/700)).

## v1.30.1 (2026-12-24)

### Mejoras

- **cuentas:** las páginas con sesión bajan menos JavaScript, y tienen su límite ([#692](https://github.com/Dsantiagomj/ta-web/pull/692)).

### Arreglos

- **personajes:** si el selector no se puede bajar, su hueco se quita ([#687](https://github.com/Dsantiagomj/ta-web/pull/687)).
- **panel:** lo que se borra de una conversación se va en vivo, y los números bajan al decidir ([#689](https://github.com/Dsantiagomj/ta-web/pull/689)).
- **checklists:** el panel del grupo no se abre si ya seguiste con otra cosa ([#694](https://github.com/Dsantiagomj/ta-web/pull/694)).
- **checklists:** el panel del grupo tampoco se abre si te fuiste con el teclado o a otro control ([#696](https://github.com/Dsantiagomj/ta-web/pull/696)).

### Interno

- **comentarios:** la isla se reparte en el hilo, el comentario, la caja y el reporte ([#685](https://github.com/Dsantiagomj/ta-web/pull/685)).
- **tablero:** el tablero y los intercambios pasan por memberRoute ([#688](https://github.com/Dsantiagomj/ta-web/pull/688)).
- **checklists:** ChecklistParts.tsx y checklist.css se reparten por piezas ([#690](https://github.com/Dsantiagomj/ta-web/pull/690)).
- **cabecera:** SiteHeader.tsx y AccountButton.tsx se reparten por piezas ([#691](https://github.com/Dsantiagomj/ta-web/pull/691)).
- **agentes:** el mapa del repo pasa a su documento y AGENTS.md vuelve a decir lo que hay ([#693](https://github.com/Dsantiagomj/ta-web/pull/693)).

## v1.30.0 (2026-12-24)

### Nuevo

- **Intercambio de almas (`TRADES_ENABLED`):** la lista del Ocre dice con quién de tu servidor puedes cambiar repetidas, y `/intercambios` reúne las ofertas, los cambios abiertos y las almas que ofreces ([#678](https://github.com/Dsantiagomj/ta-web/pull/678)). Cada cambio tiene su conversación en vivo ([#661](https://github.com/Dsantiagomj/ta-web/pull/661)), cada persona confirma lo suyo y se actualiza su lista ([#662](https://github.com/Dsantiagomj/ta-web/pull/662)), y se puede reportar y bloquear ([#670](https://github.com/Dsantiagomj/ta-web/pull/670), [#683](https://github.com/Dsantiagomj/ta-web/pull/683), [#686](https://github.com/Dsantiagomj/ta-web/pull/686)). Con el interruptor apagado las rutas responden 404 y no se ve nada. La privacidad y las cookies lo cuentan desde esta versión.
- **Panel:** «Duplicar» funciona en los logros, los metalogros y las guías de Dofus ([#653](https://github.com/Dsantiagomj/ta-web/pull/653)). Una página que tiene otras dentro no se borra ([#656](https://github.com/Dsantiagomj/ta-web/pull/656)), salvo que se borren todas juntas ([#676](https://github.com/Dsantiagomj/ta-web/pull/676)).

### Mejoras

- Un solo anillo de foco, y 44 px en todo lo que se toca con el dedo ([#663](https://github.com/Dsantiagomj/ta-web/pull/663)).
- Una sola pieza para cada cosa que se repetía: avisos y copiar ([#649](https://github.com/Dsantiagomj/ta-web/pull/649)), casillas, barras, plegables y listas vacías ([#672](https://github.com/Dsantiagomj/ta-web/pull/672)), tarjetas ([#680](https://github.com/Dsantiagomj/ta-web/pull/680)), diálogos con salida animada ([#673](https://github.com/Dsantiagomj/ta-web/pull/673), [#677](https://github.com/Dsantiagomj/ta-web/pull/677)) y duraciones del movimiento ([#660](https://github.com/Dsantiagomj/ta-web/pull/660)).
- El selector de personaje se descarga solo con dos personajes o más ([#666](https://github.com/Dsantiagomj/ta-web/pull/666)), y su sitio está guardado desde el principio, así que la página no se mueve ([#682](https://github.com/Dsantiagomj/ta-web/pull/682)).
- En la cuenta, las tarjetas tienen más aire y «Eliminar la cuenta» lleva su borde de aviso ([#681](https://github.com/Dsantiagomj/ta-web/pull/681)).

### Arreglos

- Dos pestañas que marcan casi a la vez ya no pierden ninguna marca ([#659](https://github.com/Dsantiagomj/ta-web/pull/659)), y lo marcado sube a la cuenta aunque se salga de la web enseguida ([#664](https://github.com/Dsantiagomj/ta-web/pull/664)).
- Los informes de error ya no llevan lo que escribe la gente en mensajes, notas y comentarios ([#658](https://github.com/Dsantiagomj/ta-web/pull/658)).
- El tablero ya no promete que nadie sepa quién reportó en una conversación de dos ([#667](https://github.com/Dsantiagomj/ta-web/pull/667)).
- El menú «…» de los mensajes recibe el foco también con movimiento reducido ([#686](https://github.com/Dsantiagomj/ta-web/pull/686)).
- El planificador responde que no hay sesión, y no un error del servidor, si la cuenta se borra a mitad de una petición ([#671](https://github.com/Dsantiagomj/ta-web/pull/671)).

### Interno

- **Rutas de cuentas:** un solo lector del cuerpo ([#668](https://github.com/Dsantiagomj/ta-web/pull/668)), una sola respuesta y comprobación de origen ([#671](https://github.com/Dsantiagomj/ta-web/pull/671)), un solo contador de peticiones ([#675](https://github.com/Dsantiagomj/ta-web/pull/675)) y un solo molde con las comprobaciones, `memberRoute` ([#679](https://github.com/Dsantiagomj/ta-web/pull/679)).
- Las colecciones que Torre publica se definen de una sola forma ([#652](https://github.com/Dsantiagomj/ta-web/pull/652)), y el tablero y los intercambios comparten mensajes, bloqueos y avisos ([#654](https://github.com/Dsantiagomj/ta-web/pull/654)).
- La CI nombra las pruebas que pasan solo al reintentar ([#669](https://github.com/Dsantiagomj/ta-web/pull/669)) y enseña la cobertura ([#674](https://github.com/Dsantiagomj/ta-web/pull/674)). Las que cortan la red la cortan también en WebKit ([#665](https://github.com/Dsantiagomj/ta-web/pull/665)).

## v1.29.0 (2026-12-23)

### Nuevo

- **Premium de regalo al crear la cuenta:** toda cuenta creada hasta el 31 de diciembre recibe Premium hasta ese día, con correo, Google o Discord, y se apaga solo al pasar la fecha ([#655](https://github.com/Dsantiagomj/ta-web/pull/655)).
- **Intercambio de almas (apagado, `TRADES_ENABLED`), solo el servidor:** las tablas y quién encaja con quién ([#638](https://github.com/Dsantiagomj/ta-web/pull/638)); publicar las repetidas y buscar con quién cambiarlas ([#640](https://github.com/Dsantiagomj/ta-web/pull/640)); ofrecer, contraofertar, aceptar y cerrar ([#651](https://github.com/Dsantiagomj/ta-web/pull/651)). Con el interruptor apagado las rutas responden 404 y no se ve nada.

### Arreglos

- Con el reloj atrasado y el navegador lleno, lo que se marca llega a la cuenta aunque otra isla escriba a la vez, y «Seguir donde ibas» apunta también lo que se marca antes de que responda la cuenta ([#646](https://github.com/Dsantiagomj/ta-web/pull/646)).
- Sin Premium o sin sesión, el navegador ya no guarda por dónde iba el lector ([#650](https://github.com/Dsantiagomj/ta-web/pull/650)).
- Una cuenta bloqueada no recibe ni pide los avisos en vivo ([#644](https://github.com/Dsantiagomj/ta-web/pull/644)).
- En el panel, la copia de un logro ya no cuenta como contenido importado ([#648](https://github.com/Dsantiagomj/ta-web/pull/648)).

### Interno

- **Un solo almacén del progreso:** toda escritura pasa por `updateProgress`, que lee lo último, escribe y avisa; las islas lo siguen y no guardan copias ([#621](https://github.com/Dsantiagomj/ta-web/pull/621)). El cambio de personaje avisa por su propio canal ([#646](https://github.com/Dsantiagomj/ta-web/pull/646)).
- Una sola forma de guardar en caché lo que lee el sitio, `cachedDoc` y `cachedList` ([#611](https://github.com/Dsantiagomj/ta-web/pull/611)), también para los lugares del tablero ([#631](https://github.com/Dsantiagomj/ta-web/pull/631)), y un solo sitio para los permisos de lectura ([#613](https://github.com/Dsantiagomj/ta-web/pull/613)).
- Pruebas que fijan lo que hacen hoy las colecciones del panel ([#647](https://github.com/Dsantiagomj/ta-web/pull/647)), y la de «Seguir donde ibas» espera a la cuenta y a la isla ([#645](https://github.com/Dsantiagomj/ta-web/pull/645)).

## v1.28.0 (2026-12-23)

### Nuevo

- **Tablero en vivo:** los mensajes, las peticiones para unirse y los avisos llegan sin recargar, por una sola conexión (`GET /api/en-vivo`, Server-Sent Events) por pestaña a la vista y con sesión. Dice qué cambió, nunca el contenido ([#642](https://github.com/Dsantiagomj/ta-web/pull/642)).
- **«Quiero unirme»:** quien responde a un anuncio pide entrar con un botón, el autor ve en la tarjeta quién espera y lo suma desde ahí. El nivel se pide de 1 a 200 y avisa mientras se escribe ([#635](https://github.com/Dsantiagomj/ta-web/pull/635)).
- **«Te sumó al grupo»:** la web avisa una vez a quien sumaron ([#637](https://github.com/Dsantiagomj/ta-web/pull/637)).

### Arreglos

- Quién pidió unirse lo dice el servidor, así que también se sabe en una conversación larga ([#639](https://github.com/Dsantiagomj/ta-web/pull/639)).
- Un bloqueo se puede quitar aunque esa persona borre el personaje ([#627](https://github.com/Dsantiagomj/ta-web/pull/627)).
- Un borrador estropeado ya no rompe el formulario del tablero ([#628](https://github.com/Dsantiagomj/ta-web/pull/628)).
- La lista de almas del Ocre ya no se queda vacía en la caché si la base falla un momento ([#641](https://github.com/Dsantiagomj/ta-web/pull/641)).
- Con el navegador lleno, otra pestaña ya no da por enviada una marca que no cupo ([#630](https://github.com/Dsantiagomj/ta-web/pull/630)), e importar el progreso o cambiar de personaje dicen que falta espacio ([#632](https://github.com/Dsantiagomj/ta-web/pull/632)).
- Leer el hilo público de comentarios vuelve a respetar su caché de un minuto ([#636](https://github.com/Dsantiagomj/ta-web/pull/636)).

### Interno

- Los metadatos de cada tipo de página salen del mismo molde ([#614](https://github.com/Dsantiagomj/ta-web/pull/614)), y la lectura de cada página pasa de `src/app` a `src/lib` ([#610](https://github.com/Dsantiagomj/ta-web/pull/610)).
- Una sola forma de llamar a la API desde las islas, `apiFetch` ([#619](https://github.com/Dsantiagomj/ta-web/pull/619)), y un solo módulo para lo que guarda el navegador, `src/lib/browser-storage/` ([#620](https://github.com/Dsantiagomj/ta-web/pull/620)).
- La prueba del panel de Apariencia espera a que termine de abrirse ([#634](https://github.com/Dsantiagomj/ta-web/pull/634)).
- La documentación dice que el tablero ya está encendido en producción ([#629](https://github.com/Dsantiagomj/ta-web/pull/629)).

## v1.27.0 (2026-12-23)

### Nuevo

- **Tablero de anuncios (apagado por defecto con `BOARD_ENABLED`):** una cuenta con Premium publica para qué mazmorra, misión o paso busca gente, y cualquier cuenta responde.
  - Servidor: cinco tablas de miembros que cuelgan de la cuenta, sus reglas, la exportación y el borrado ([#585](https://github.com/Dsantiagomj/ta-web/pull/585)); los destinos y las rutas de lectura ([#589](https://github.com/Dsantiagomj/ta-web/pull/589)); publicar, responder, renovar y borrar ([#591](https://github.com/Dsantiagomj/ta-web/pull/591)); reportar y bloquear ([#593](https://github.com/Dsantiagomj/ta-web/pull/593)); quitar a alguien del grupo sin bloquearlo ([#600](https://github.com/Dsantiagomj/ta-web/pull/600)); buscar para qué publicar y la última respuesta sin leer en `/api/me` ([#608](https://github.com/Dsantiagomj/ta-web/pull/608)).
  - Páginas: el botón «Buscar gente» de checklists y guías, con su panel ([#598](https://github.com/Dsantiagomj/ta-web/pull/598)); publicar, conversar, reportar y bloquear desde él ([#605](https://github.com/Dsantiagomj/ta-web/pull/605)); la página `/tablero` y su fila en el menú de la cuenta ([#616](https://github.com/Dsantiagomj/ta-web/pull/616)); «Ver en grande», la vuelta al mismo paso y el aviso de una respuesta ([#617](https://github.com/Dsantiagomj/ta-web/pull/617)); y una respuesta que llega tarde ya no pisa lo nuevo ([#625](https://github.com/Dsantiagomj/ta-web/pull/625)).
  - Panel: la cola de moderación ([#595](https://github.com/Dsantiagomj/ta-web/pull/595)).
  - Textos: qué guarda el tablero, en Mi cuenta y en las políticas de privacidad y de cookies ([#618](https://github.com/Dsantiagomj/ta-web/pull/618)), que una migración publica al desplegar ([#624](https://github.com/Dsantiagomj/ta-web/pull/624)).
  - Con el tablero apagado las rutas responden 404 y no se ve nada.
- **Novedades:** la página `/novedades` cuenta lo que cambia en la web, sin detalles técnicos ([#601](https://github.com/Dsantiagomj/ta-web/pull/601)).
- **Personajes por servidor:** las tarjetas de «Personaje» van agrupadas, primero el servidor del personaje activo. Un personaje con clase ya no se guarda sin servidor (400 `missing_server`), y uno antiguo sin él sale el primero y lo pide ([#592](https://github.com/Dsantiagomj/ta-web/pull/592)).
- **Cuentas de la web, en el panel:** `/admin/miembros` lista todas las cuentas, con filtros, búsqueda y orden, y desde cada una se da o se quita Premium y se bloquea o desbloquea ([#623](https://github.com/Dsantiagomj/ta-web/pull/623)).

### Arreglos

- Marcar algo ya no borra lo que otra página acaba de guardar. Pasaba en Firefox al volver con «atrás» de una checklist a otra ([#612](https://github.com/Dsantiagomj/ta-web/pull/612)).
- Con el navegador lleno, cerrar sesión, importar el progreso y cambiar de personaje ya no pierden marcas ([#615](https://github.com/Dsantiagomj/ta-web/pull/615)).
- El planificador de una cuenta ya no vuelve al navegador si su respuesta llega después de cerrar sesión ([#609](https://github.com/Dsantiagomj/ta-web/pull/609)).
- Un reinicio ya no devuelve páginas viejas: el servidor de producción vacía al arrancar las páginas y los datos que Next guarda en el disco del contenedor ([#594](https://github.com/Dsantiagomj/ta-web/pull/594)).
- `/api/health` responde y `/api/ready` da su 503 aunque el servidor arranque sin base ([#597](https://github.com/Dsantiagomj/ta-web/pull/597)).
- Cada página avisa, en el registro y en Sentry, antes de que su lectura llegue a los 2 MB que Next no guarda ([#602](https://github.com/Dsantiagomj/ta-web/pull/602)).
- Las tarjetas de checklists y de guías de Dofus leen con los permisos de un visitante: un huevo cuya guía sigue en borrador no sale hasta que se publica ([#604](https://github.com/Dsantiagomj/ta-web/pull/604)).
- Los scripts que escriben contenido público avisan de que hay que reiniciar el servicio `web` para que se vea ([#590](https://github.com/Dsantiagomj/ta-web/pull/590)).
- La ventana «Encima del juego» no vuelve a pedir un paso que ya cambió, y el plazo del monitor de copias cubre una corrida lenta ([#588](https://github.com/Dsantiagomj/ta-web/pull/588)).

### Interno

- Este archivo, y cada release con su sección ([#596](https://github.com/Dsantiagomj/ta-web/pull/596)).
- Un segundo monitor avisa si producción pierde la base ([#599](https://github.com/Dsantiagomj/ta-web/pull/599)).
- El menú «…» de los comentarios y los límites del tablero, en módulos que se pueden compartir ([#603](https://github.com/Dsantiagomj/ta-web/pull/603)).
- Pruebas que fijan las claves, las lecturas y el SEO de cada página antes de mover su código ([#607](https://github.com/Dsantiagomj/ta-web/pull/607)).
- La migración de los textos legales dice en el registro qué pieza falta y de cuándo es la página ([#584](https://github.com/Dsantiagomj/ta-web/pull/584)), y `docs/legal/` recoge que los textos ya están publicados ([#587](https://github.com/Dsantiagomj/ta-web/pull/587)).

## v1.26.0 (2026-12-23)

### Nuevo

- **Metalogros por personaje (Premium):** `/metalogros` enseña qué logros completó cada personaje, con el selector de personaje y la cuenta total ([#550](https://github.com/Dsantiagomj/ta-web/pull/550)). Un logro sin todos sus objetivos del juego nunca sale «Completo», y las filas que piden varias misiones las piden todas ([#562](https://github.com/Dsantiagomj/ta-web/pull/562)).
- **Almas del Ocre en la checklist del 1 al 200:** cada paso con una mazmorra que cuenta para el Ocre lista sus jefes, la piedra de alma y una casilla que es la misma de la checklist del Ocre ([#540](https://github.com/Dsantiagomj/ta-web/pull/540)).
- **El planificador va con la cuenta:** los Dofus elegidos, las mazmorras hechas y los objetos que ya se tienen se guardan por personaje en el servidor; lo que había en el navegador sube solo ([#573](https://github.com/Dsantiagomj/ta-web/pull/573)).
- **Personajes:** Premium llega hasta 99 ([#556](https://github.com/Dsantiagomj/ta-web/pull/556)). El menú de la cuenta enseña solo el activo y la lista entra en el mismo panel, con buscador desde el quinto ([#548](https://github.com/Dsantiagomj/ta-web/pull/548)).
- **Notas de la cuenta:** la nota de un paso ya no depende del personaje activo ([#549](https://github.com/Dsantiagomj/ta-web/pull/549)).
- **404 útil:** la página no encontrada ofrece el buscador y los índices, y llega completa sin JavaScript ([#555](https://github.com/Dsantiagomj/ta-web/pull/555)).
- **Pasos con página propia:** `/<slug>/paso/<n>` para quien navega sin JavaScript, con `noindex` y canónica en la checklist, y `GET /api/pasos/<slug>/<stepId>` para pedir un paso suelto ([#534](https://github.com/Dsantiagomj/ta-web/pull/534)).
- Los textos legales aprobados se publican con el release, por una migración que cambia las dos páginas o ninguna ([#579](https://github.com/Dsantiagomj/ta-web/pull/579)).

### Mejoras

- **Checklists más ligeras:** la página lleva solo la lista y el primer paso; los demás llegan al abrirlos, con el siguiente pedido por adelantado ([#536](https://github.com/Dsantiagomj/ta-web/pull/536)). La pestaña Objetos también llega al abrirla ([#538](https://github.com/Dsantiagomj/ta-web/pull/538)).
- **Menos peticiones por visita:** una sola consulta de sesión por página, y ninguna para quien nunca entró ([#535](https://github.com/Dsantiagomj/ta-web/pull/535)); el hilo público de comentarios se guarda un minuto en la CDN ([#532](https://github.com/Dsantiagomj/ta-web/pull/532)); el proxy resuelve las direcciones con una copia en memoria, sin llamarse a sí mismo ([#543](https://github.com/Dsantiagomj/ta-web/pull/543)).
- El refresco de los datos del juego lee cada colección por páginas al buscar qué imágenes faltan ([#533](https://github.com/Dsantiagomj/ta-web/pull/533)).
- Título propio en cada pestaña de la cuenta, metadatos de `/premium` y ajustes de `robots.txt` ([#551](https://github.com/Dsantiagomj/ta-web/pull/551)).

### Arreglos

- **Checklists:** un paso con todas sus misiones hechas sale siempre marcado, también si se terminaron en otra página u otro dispositivo ([#539](https://github.com/Dsantiagomj/ta-web/pull/539), [#542](https://github.com/Dsantiagomj/ta-web/pull/542)). Si faltan los detalles de los pasos, la página se pinta igual ([#575](https://github.com/Dsantiagomj/ta-web/pull/575)).
- **Comentarios y notas:** publicar, editar o guardar justo antes de cerrar la pestaña ya no pierde el cambio, porque la petición va con `keepalive` ([#544](https://github.com/Dsantiagomj/ta-web/pull/544), [#546](https://github.com/Dsantiagomj/ta-web/pull/546)). Si `/api/me` no contesta, los comentarios se leen igual ([#541](https://github.com/Dsantiagomj/ta-web/pull/541)).
- **Planificador:** lo marcado antes de conocer al personaje se guarda en él ([#537](https://github.com/Dsantiagomj/ta-web/pull/537)), y «Copiar lo que falta» lo espera ([#547](https://github.com/Dsantiagomj/ta-web/pull/547)).
- **Cuatro fallos visibles:** comentarios sin respuesta, vista sin conexión, título del directo e iconos vacíos ([#567](https://github.com/Dsantiagomj/ta-web/pull/567)).
- **Registro:** crear una cuenta con correo la guarda entera o no guarda nada ([#565](https://github.com/Dsantiagomj/ta-web/pull/565)). El límite por navegador cuenta igual con correo, Google y Discord, también con registros simultáneos ([#574](https://github.com/Dsantiagomj/ta-web/pull/574), [#578](https://github.com/Dsantiagomj/ta-web/pull/578)), y su aviso habla de registros ([#577](https://github.com/Dsantiagomj/ta-web/pull/577)). El cupo diario se reparte mejor entre redes ([#559](https://github.com/Dsantiagomj/ta-web/pull/559)).
- **Peticiones a la vez:** crear el personaje y guardar progreso ya no choca ([#557](https://github.com/Dsantiagomj/ta-web/pull/557)); eliminar la cuenta termina siempre ([#569](https://github.com/Dsantiagomj/ta-web/pull/569)), y una petición de una cuenta borrada responde 401 en vez de 500 ([#566](https://github.com/Dsantiagomj/ta-web/pull/566)).
- **Código por correo:** el código que llega siempre vale, y el anterior sigue valiendo si el correo nuevo no sale ([#527](https://github.com/Dsantiagomj/ta-web/pull/527), [#580](https://github.com/Dsantiagomj/ta-web/pull/580)).
- **Salir de la cuenta:** no deja sus datos en el navegador ([#561](https://github.com/Dsantiagomj/ta-web/pull/561)). Las importaciones vencidas se borran para todas las cuentas ([#563](https://github.com/Dsantiagomj/ta-web/pull/563)).
- **Caché:** cada arranque vacía la CDN ([#529](https://github.com/Dsantiagomj/ta-web/pull/529)), un error del servidor nunca se queda guardado ([#572](https://github.com/Dsantiagomj/ta-web/pull/572)), y un cambio en las almas del Ocre caduca las demás checklists ([#581](https://github.com/Dsantiagomj/ta-web/pull/581)).
- **Pantallas:** el menú de la cuenta cabe en una pantalla baja ([#583](https://github.com/Dsantiagomj/ta-web/pull/583)), las páginas de error salen con el tema de quien las ve ([#576](https://github.com/Dsantiagomj/ta-web/pull/576)) y el foco llega a su sitio en equipos lentos ([#570](https://github.com/Dsantiagomj/ta-web/pull/570)).

### Interno

- **Copias de la base:** la del volumen va primero y una subida fallida se repite al día siguiente ([#553](https://github.com/Dsantiagomj/ta-web/pull/553)); la tarea avisa al empezar y no repite una subida rechazada ([#582](https://github.com/Dsantiagomj/ta-web/pull/582)).
- Los fallos del refresco semanal llegan a Sentry ([#560](https://github.com/Dsantiagomj/ta-web/pull/560)), y leer el original de una imagen tiene tope de tiempo ([#531](https://github.com/Dsantiagomj/ta-web/pull/531)).
- Los contadores de uso guardan el fin de su ventana ([#528](https://github.com/Dsantiagomj/ta-web/pull/528)). Los textos de `/premium` salen de su módulo y valen con cualquier límite de dispositivos ([#564](https://github.com/Dsantiagomj/ta-web/pull/564)).
- Dependencias: `@lhci/cli` 0.16.1 y `semver` ([#554](https://github.com/Dsantiagomj/ta-web/pull/554)), `@sentry/nextjs` 11.11.0 con `glob` 14 ([#568](https://github.com/Dsantiagomj/ta-web/pull/568)).
- Pruebas sin carreras en la ventana compacta, el acceso, las imágenes y el panel ([#545](https://github.com/Dsantiagomj/ta-web/pull/545), [#552](https://github.com/Dsantiagomj/ta-web/pull/552), [#571](https://github.com/Dsantiagomj/ta-web/pull/571)).
- Textos legales: almacenamiento del navegador, datos de la cuenta y copias ([#558](https://github.com/Dsantiagomj/ta-web/pull/558)).

## v1.25.1 (2026-12-22)

### Mejoras

- El sitemap, `/buscar` y el índice de búsqueda se guardan un rato en la CDN ([#526](https://github.com/Dsantiagomj/ta-web/pull/526)).

### Arreglos

- «Cerrar sesión» vuelve a cerrar la sesión en el servidor ([#530](https://github.com/Dsantiagomj/ta-web/pull/530)).

## v1.25.0 (2026-12-22)

### Nuevo

- **Esqueletos de carga:** primitivo `Skeleton` que entra a los 150 ms, y la checklist ya no salta mientras carga ([#523](https://github.com/Dsantiagomj/ta-web/pull/523)).
- **Página de error global en español** y vista de error accesible que también funciona sin conexión ([#525](https://github.com/Dsantiagomj/ta-web/pull/525)).

### Arreglos

- **Seguridad:** exportar y borrar la cuenta piden un código que llega al correo ([#520](https://github.com/Dsantiagomj/ta-web/pull/520)). Más límites en la API pública y en la del panel ([#521](https://github.com/Dsantiagomj/ta-web/pull/521), [#524](https://github.com/Dsantiagomj/ta-web/pull/524)).

### Interno

- La copia diaria de la base se guarda también fuera de Railway y avisa en Sentry si falla ([#519](https://github.com/Dsantiagomj/ta-web/pull/519)).
- `.railway/railway.ts` describe la producción real y su plan sale sin cambios ([#522](https://github.com/Dsantiagomj/ta-web/pull/522)).

## v1.24.2 (2026-12-22)

### Arreglos

- La ventana de la captura se ajusta al reutilizarla y se cierra al salir de la página ([#518](https://github.com/Dsantiagomj/ta-web/pull/518)).

## v1.24.1 (2026-12-22)

### Arreglos

- **«Encima del juego»:** la captura grande se abre en su propia ventana. Chrome no deja devolver el tamaño a una ventana Picture-in-Picture al pulsar Escape, y la del juego quedaba agrandada o movida ([#517](https://github.com/Dsantiagomj/ta-web/pull/517)).

### Interno

- Orden en la documentación del backlog ([#516](https://github.com/Dsantiagomj/ta-web/pull/516)).

## v1.24.0 (2026-12-22)

### Nuevo

- **«Encima del juego»:** abrir una captura agranda la ventana hasta su proporción, y los consejos de Torre caben ([#512](https://github.com/Dsantiagomj/ta-web/pull/512)).

### Arreglos

- El buscador de una checklist encuentra un paso por el nombre de sus misiones, el de Torre y el del juego ([#434](https://github.com/Dsantiagomj/ta-web/pull/434)).
- Cerrar la captura con Escape intenta devolver su tamaño a la ventana ([#514](https://github.com/Dsantiagomj/ta-web/pull/514)).

### Interno

- La prueba del anuncio y el Ko-fi espera a la hidratación ([#513](https://github.com/Dsantiagomj/ta-web/pull/513)). Backlog de rendimiento y experiencia de uso ([#506](https://github.com/Dsantiagomj/ta-web/pull/506), [#515](https://github.com/Dsantiagomj/ta-web/pull/515)).

## v1.23.0 (2026-12-21)

### Nuevo

- **«Encima del juego» en las checklists (Premium):** una misión a la vez, con el paso plegado arriba y un punto por misión ([#510](https://github.com/Dsantiagomj/ta-web/pull/510)).

### Arreglos

- La tarjeta de Torre del pie dice si está en directo, con `GET /api/directo` y la misma caché de un minuto de la portada ([#508](https://github.com/Dsantiagomj/ta-web/pull/508)).
- En el panel, una fila nueva de «Necesitarás» empieza en Recursos y no acaba en «Otros» ([#509](https://github.com/Dsantiagomj/ta-web/pull/509)).

## v1.22.0 (2026-12-20)

### Nuevo

- **Importar progreso con vuelta atrás:** cada importación es un lote que se puede deshacer durante 30 días ([#492](https://github.com/Dsantiagomj/ta-web/pull/492)); el diálogo pregunta en qué personaje guardarla y se deshace desde `/cuenta/personaje` ([#499](https://github.com/Dsantiagomj/ta-web/pull/499)). Se ofrece una vez por cuenta, no en cada aparato ([#484](https://github.com/Dsantiagomj/ta-web/pull/484)).
- El planificador lleva el mismo selector de personaje que las checklists ([#496](https://github.com/Dsantiagomj/ta-web/pull/496)).

### Mejoras

- Montserrat deja de precargarse y el texto de las guías pinta antes ([#505](https://github.com/Dsantiagomj/ta-web/pull/505)).

### Arreglos

- **Checklists:** reiniciar una deja marcados los pasos terminados en otra ([#480](https://github.com/Dsantiagomj/ta-web/pull/480)), y el buscador del móvil dice «Buscar paso» entero ([#493](https://github.com/Dsantiagomj/ta-web/pull/493)).
- **Nombres largos:** ya no rompen «Personaje» ([#481](https://github.com/Dsantiagomj/ta-web/pull/481)), la tarjeta final de la misión ([#482](https://github.com/Dsantiagomj/ta-web/pull/482)), los comentarios ([#483](https://github.com/Dsantiagomj/ta-web/pull/483)), el grupo de una checklist ([#485](https://github.com/Dsantiagomj/ta-web/pull/485)), el menú y el selector ([#488](https://github.com/Dsantiagomj/ta-web/pull/488)) ni la tarjeta de la cuenta ([#495](https://github.com/Dsantiagomj/ta-web/pull/495)).
- **Móvil:** la hoja del grupo se ve entera ([#486](https://github.com/Dsantiagomj/ta-web/pull/486)), los botones de acceso de Perfil bajan bajo el texto ([#489](https://github.com/Dsantiagomj/ta-web/pull/489)), las pestañas de la cuenta enseñan que hay más ([#491](https://github.com/Dsantiagomj/ta-web/pull/491)) y el Ko-fi flotante no sale en las páginas de herramienta ([#490](https://github.com/Dsantiagomj/ta-web/pull/490)).
- Sin Premium, el candado del planificador va antes de las tarjetas ([#494](https://github.com/Dsantiagomj/ta-web/pull/494)). El diálogo de importar nombra cada checklist como el menú ([#498](https://github.com/Dsantiagomj/ta-web/pull/498)).
- **Progreso:** «Importarlo y salir» no borra lo que no pudo guardar ([#502](https://github.com/Dsantiagomj/ta-web/pull/502)), lo apartado del navegador no se vuelve a guardar ([#503](https://github.com/Dsantiagomj/ta-web/pull/503)), y otros arreglos de la revisión del release ([#501](https://github.com/Dsantiagomj/ta-web/pull/501), [#504](https://github.com/Dsantiagomj/ta-web/pull/504)).

### Interno

- Prueba de que nada fijo queda bajo el anuncio de abajo en el móvil ([#497](https://github.com/Dsantiagomj/ta-web/pull/497)). Investigación del LCP de las guías ([#487](https://github.com/Dsantiagomj/ta-web/pull/487)) y cierre del backlog de la auditoría de interfaz ([#500](https://github.com/Dsantiagomj/ta-web/pull/500)).

## v1.21.0 (2026-12-19)

### Nuevo

- **Checklists en grupo (Premium):** un miembro Premium invita con un enlace hasta a 7 cuentas, también gratis; cada uno marca lo suyo y ve el avance del resto ([#476](https://github.com/Dsantiagomj/ta-web/pull/476)).
- **Lista de compras del planificador (Premium):** suma los objetos de «Necesitarás» de la ruta y lleva la cuenta de lo que ya se tiene ([#477](https://github.com/Dsantiagomj/ta-web/pull/477)).
- El planificador pone en una primera parada las mazmorras que piden las guías de los Dofus elegidos ([#478](https://github.com/Dsantiagomj/ta-web/pull/478)).
- **Guía de misión:** la tarjeta «¿Terminaste la misión?» va al final, y «Guardar» y «Encima del juego», arriba con la fecha ([#475](https://github.com/Dsantiagomj/ta-web/pull/475)).

## v1.20.1 (2026-12-18)

### Arreglos

- En la cabecera, «Ver todas las guías de Dofus» queda separado del botón «Planificador» ([#474](https://github.com/Dsantiagomj/ta-web/pull/474)).

## v1.20.0 (2026-12-18)

### Nuevo

- **Premium:** página `/premium` con la tabla Gratis y Premium, candados y avisos ([#456](https://github.com/Dsantiagomj/ta-web/pull/456), [#457](https://github.com/Dsantiagomj/ta-web/pull/457)). Los permisos se comprueban en el servidor.
- **Varios personajes (Premium):** crear más de uno ([#455](https://github.com/Dsantiagomj/ta-web/pull/455)) y elegir de quién es el progreso ([#460](https://github.com/Dsantiagomj/ta-web/pull/460)). Si Premium vence no se borra nada: solo se edita el primero.
- **Misiones hechas en toda la web (Premium):** lo marcado en una guía, un logro, un Dofus o una checklist sale marcado en los demás ([#465](https://github.com/Dsantiagomj/ta-web/pull/465)).
- **Planificador de Dofus (Premium):** `/planificador` arma la ruta con lo que le falta al personaje, en el orden de los requisitos y con las mazmorras juntas ([#471](https://github.com/Dsantiagomj/ta-web/pull/471)).
- **Leer jugando (Premium):** modo compacto en `/compacto/<slug>` ([#459](https://github.com/Dsantiagomj/ta-web/pull/459)) y la guía encima del juego, con Document Picture-in-Picture en Chrome y Edge ([#462](https://github.com/Dsantiagomj/ta-web/pull/462)).
- **Guías guardadas (Premium):** lista en la cuenta y copia sin conexión en cada dispositivo ([#464](https://github.com/Dsantiagomj/ta-web/pull/464)), con aviso cuando Torre las actualiza ([#467](https://github.com/Dsantiagomj/ta-web/pull/467)). Las imágenes se guardan con CORS para no llenar la cuota del navegador ([#470](https://github.com/Dsantiagomj/ta-web/pull/470)).
- **Más de Premium:** notas en los pasos ([#463](https://github.com/Dsantiagomj/ta-web/pull/463)), contador de almas del Ocre ([#466](https://github.com/Dsantiagomj/ta-web/pull/466)), «Seguir donde ibas» en el menú de la cuenta ([#468](https://github.com/Dsantiagomj/ta-web/pull/468)) y «Mi equipo», con lo que hizo cada personaje ([#469](https://github.com/Dsantiagomj/ta-web/pull/469)).
- Bonta, Brâkmar y Ocre pasan a ser temas de Premium; Amakna y Arcano siguen gratis ([#461](https://github.com/Dsantiagomj/ta-web/pull/461)).
- Una cuenta gratis conserva abiertas solo sus sesiones más nuevas ([#453](https://github.com/Dsantiagomj/ta-web/pull/453)), y `/entrar` explica por qué se cerró la otra ([#458](https://github.com/Dsantiagomj/ta-web/pull/458)).

### Arreglos

- El progreso de un personaje no se mezcla con el de otro, y el límite de guías guardadas aguanta peticiones simultáneas ([#473](https://github.com/Dsantiagomj/ta-web/pull/473)).

### Interno

- El smoke acepta la política de scripts de los anuncios ([#451](https://github.com/Dsantiagomj/ta-web/pull/451)). CI en verde con `vite` 8.3.8 y la prueba del menú sobre el Ko-fi ([#454](https://github.com/Dsantiagomj/ta-web/pull/454)).

## v1.19.0 (2026-12-14)

### Mejoras

- **Lo que Torre publica sale en menos de un minuto:** guardar en el panel vacía el HTML de la CDN, y las páginas pueden durar un día guardadas ([#449](https://github.com/Dsantiagomj/ta-web/pull/449)).

### Arreglos

- **Seguridad:** el panel vive en su propio dominio, separado del sitio público ([#450](https://github.com/Dsantiagomj/ta-web/pull/450)). Enlaces, comparaciones de tokens y subidas de imágenes más estrictos ([#446](https://github.com/Dsantiagomj/ta-web/pull/446)). Cambiar el correo pide confirmarlo, y hay más topes en el registro y el progreso ([#448](https://github.com/Dsantiagomj/ta-web/pull/448)).

### Interno

- `dompurify` 3.5.1, `minimatch` 11.0.13 y las acciones de GitHub fijadas por SHA ([#447](https://github.com/Dsantiagomj/ta-web/pull/447)).
- Las políticas de privacidad y de cookies cuentan la publicidad ([#445](https://github.com/Dsantiagomj/ta-web/pull/445)).

## v1.18.0 (2026-12-14)

### Nuevo

- **Publicidad:** AdSense y flower-ads en la web pública, nunca para miembros Premium ([#442](https://github.com/Dsantiagomj/ta-web/pull/442)). Las redes se gestionan desde el panel, en «Publicidad», sin desplegar ([#443](https://github.com/Dsantiagomj/ta-web/pull/443)).

### Arreglos

- Las redes que necesitan consentimiento esperan a que esté resuelto, y ninguna carga en la vista previa ([#444](https://github.com/Dsantiagomj/ta-web/pull/444)).

## v1.17.0 (2026-12-14)

### Nuevo

- **Límite de cuentas:** tope diario de registros con correo ([#438](https://github.com/Dsantiagomj/ta-web/pull/438)), límite de cuentas por navegador ([#439](https://github.com/Dsantiagomj/ta-web/pull/439)), e informe y bloqueo de cuentas en el panel ([#440](https://github.com/Dsantiagomj/ta-web/pull/440)).

### Mejoras

- **Checklists:** lo que cierra un paso va en una línea, y las coordenadas y el nivel de cada misión, en columnas fijas ([#435](https://github.com/Dsantiagomj/ta-web/pull/435)).
- Las notas de «Necesitarás» se leen de arriba abajo, en dos columnas como mucho ([#436](https://github.com/Dsantiagomj/ta-web/pull/436)).
- La fila «Modo» solo dice «Oscuro» o «Claro» ([#437](https://github.com/Dsantiagomj/ta-web/pull/437)).

### Arreglos

- **Seguridad:** el registro responde lo mismo en todos los casos ([#441](https://github.com/Dsantiagomj/ta-web/pull/441)).

## v1.16.0 (2026-12-13)

### Nuevo

- El menú de la cuenta recupera el interruptor de modo claro y oscuro ([#433](https://github.com/Dsantiagomj/ta-web/pull/433)).
- El diálogo de importar progreso enseña el huevo de cada checklist ([#431](https://github.com/Dsantiagomj/ta-web/pull/431)).

### Arreglos

- El menú de la cabecera ve el personaje recién creado sin recargar ([#432](https://github.com/Dsantiagomj/ta-web/pull/432)).

## v1.15.1 (2026-12-13)

### Arreglos

- **Seguridad:** la Content-Security-Policy bloquea en vez de solo avisar ([#429](https://github.com/Dsantiagomj/ta-web/pull/429)).

## v1.15.0 (2026-12-13)

### Nuevo

- **Cuentas de miembros:** base de las pantallas ([#401](https://github.com/Dsantiagomj/ta-web/pull/401)); entrar y registrarse con correo, Google o Discord ([#404](https://github.com/Dsantiagomj/ta-web/pull/404)); Perfil ([#405](https://github.com/Dsantiagomj/ta-web/pull/405)); Personaje ([#406](https://github.com/Dsantiagomj/ta-web/pull/406)) con la cabeza de su clase ([#409](https://github.com/Dsantiagomj/ta-web/pull/409)); Privacidad, para descargar los datos o borrar la cuenta ([#407](https://github.com/Dsantiagomj/ta-web/pull/407)). Las tres pestañas y la bienvenida se rediseñan después ([#413](https://github.com/Dsantiagomj/ta-web/pull/413)).
- **Menú de la cuenta** con el personaje y su servidor ([#414](https://github.com/Dsantiagomj/ta-web/pull/414)); la apariencia completa se queda en «Mi cuenta» y el pie enlaza los términos ([#420](https://github.com/Dsantiagomj/ta-web/pull/420)). `/entrar` recuerda el último método usado ([#411](https://github.com/Dsantiagomj/ta-web/pull/411)).
- **Comentarios en las guías de misión:** tablas, reglas y API ([#422](https://github.com/Dsantiagomj/ta-web/pull/422)), la sección en la guía ([#425](https://github.com/Dsantiagomj/ta-web/pull/425)) y la moderación en el panel ([#424](https://github.com/Dsantiagomj/ta-web/pull/424)), donde se desbloquea y nada de un bloqueado vuelve a verse ([#426](https://github.com/Dsantiagomj/ta-web/pull/426)).
- La lista de testers de la beta se edita desde el panel ([#418](https://github.com/Dsantiagomj/ta-web/pull/418)).

### Mejoras

- Cabecera más ligera, con «Apariencia» y la búsqueda centrada; las secciones «Próximamente» salen de ella ([#412](https://github.com/Dsantiagomj/ta-web/pull/412)).

### Arreglos

- La CSP permite el dominio de las imágenes en el panel ([#398](https://github.com/Dsantiagomj/ta-web/pull/398)) y el traductor de Chrome ([#410](https://github.com/Dsantiagomj/ta-web/pull/410)).
- El menú de un comentario se ve entero y por encima del Ko-fi ([#428](https://github.com/Dsantiagomj/ta-web/pull/428)). Hallazgos de la revisión del release ([#427](https://github.com/Dsantiagomj/ta-web/pull/427)).

### Interno

- El smoke de cuentas va contra la URL desplegada ([#397](https://github.com/Dsantiagomj/ta-web/pull/397)). Eventos de registro e importación en Umami, sin datos personales ([#417](https://github.com/Dsantiagomj/ta-web/pull/417)).
- Textos legales de cuentas y comentarios ([#419](https://github.com/Dsantiagomj/ta-web/pull/419), [#421](https://github.com/Dsantiagomj/ta-web/pull/421)). Backlog de cuentas, comentarios y Premium ([#400](https://github.com/Dsantiagomj/ta-web/pull/400), [#415](https://github.com/Dsantiagomj/ta-web/pull/415), [#416](https://github.com/Dsantiagomj/ta-web/pull/416)).

## v1.14.0 (2026-12-10)

### Mejoras

- **Caché más precisa:** guardar en el panel caduca solo lo que cambió para el visitante ([#394](https://github.com/Dsantiagomj/ta-web/pull/394)), y un cambio compartido, solo las páginas que lo enseñan ([#396](https://github.com/Dsantiagomj/ta-web/pull/396)).
- Una checklist larga ya no cuelga el editor del panel: selectores propios y un parche de `payload` ([#384](https://github.com/Dsantiagomj/ta-web/pull/384)).

### Interno

- El servidor recorta las horas futuras antes de mezclar el progreso, con pruebas de propiedades de la mezcla ([#370](https://github.com/Dsantiagomj/ta-web/pull/370)).

## v1.13.0 (2026-12-09)

### Nuevo

- **Aviso de Torre en la portada:** un bocadillo sobre su pregunta, que se puede cerrar ([#369](https://github.com/Dsantiagomj/ta-web/pull/369)). Se escribe en «Ajustes del sitio», con texto, enlace y fechas ([#368](https://github.com/Dsantiagomj/ta-web/pull/368)).

### Arreglos

- En el panel, una casilla dice la etiqueta de su campo a los lectores de pantalla ([#367](https://github.com/Dsantiagomj/ta-web/pull/367)).

## v1.12.0 (2026-12-09)

### Nuevo

- En el panel, una guía de misión nueva trae 15 pasos, cada uno con un texto y dos capturas ([#366](https://github.com/Dsantiagomj/ta-web/pull/366)).

## v1.11.2 (2026-12-09)

### Arreglos

- Una fila rota de DofusDB ya no para el refresco semanal: se lee fila a fila, se deja fuera la que falla y el informe la nombra. La tarea corre a medianoche en Colombia ([#365](https://github.com/Dsantiagomj/ta-web/pull/365)).

## v1.11.1 (2026-12-08)

### Arreglos

- Las checklists largas se guardan en el panel aunque pasen de 1 MB ([#364](https://github.com/Dsantiagomj/ta-web/pull/364)).

## v1.11.0 (2026-12-07)

### Nuevo

- Las listas de misiones de Bonta y de Brâkmar salen en el panel de su ciudad, detectadas por el texto ([#361](https://github.com/Dsantiagomj/ta-web/pull/361)).

### Arreglos

- Desmarcar deja una marca de borrado en el progreso, para que no vuelva al sincronizar ([#354](https://github.com/Dsantiagomj/ta-web/pull/354)).
- Un texto vacío en un borrador ya no tumba la página ([#362](https://github.com/Dsantiagomj/ta-web/pull/362)).

### Interno

- **Preparación de las cuentas:** modelo de amenazas ([#352](https://github.com/Dsantiagomj/ta-web/pull/352)), Sentry sin correos, cookies ni cuerpos de cuentas ([#353](https://github.com/Dsantiagomj/ta-web/pull/353)), Content-Security-Policy en modo de prueba ([#357](https://github.com/Dsantiagomj/ta-web/pull/357)) y smoke del panel detrás de Cloudflare Access ([#356](https://github.com/Dsantiagomj/ta-web/pull/356)).
- Simulacro de restauración de la copia diaria de la base ([#355](https://github.com/Dsantiagomj/ta-web/pull/355)).

## v1.10.0 (2026-12-07)

### Nuevo

- En el panel, los campos de objeto buscan y enlazan cualquier objeto de DofusDB ([#359](https://github.com/Dsantiagomj/ta-web/pull/359)), con todas las palabras en cualquier orden ([#360](https://github.com/Dsantiagomj/ta-web/pull/360)).
- El texto alternativo de una imagen es opcional: la guía usa su pie o su título ([#358](https://github.com/Dsantiagomj/ta-web/pull/358)).

## v1.9.1 (2026-12-07)

### Arreglos

- Las notas de «Necesitarás» encuentran su objeto sin mirar la puntuación ([#347](https://github.com/Dsantiagomj/ta-web/pull/347)), y las de «Recompensas» conservan el texto de Torre ([#351](https://github.com/Dsantiagomj/ta-web/pull/351)).

### Interno

- El volumen de las copias declara su tamaño ([#343](https://github.com/Dsantiagomj/ta-web/pull/343)).

## v1.9.0 (2026-12-07)

### Nuevo

- `pnpm links:audit` rastrea el sitio y lista lo que falta por enlazar ([#339](https://github.com/Dsantiagomj/ta-web/pull/339)). Un título solo se enlaza cuando el texto es ese título ([#341](https://github.com/Dsantiagomj/ta-web/pull/341)).

### Arreglos

- «Necesitarás» reconoce un objeto aunque la nota cambie mayúsculas o tildes, o no diga la cantidad ([#334](https://github.com/Dsantiagomj/ta-web/pull/334)).
- **Seguridad:** cabeceras de seguridad en la web y el panel, y menos campos internos en la API pública ([#333](https://github.com/Dsantiagomj/ta-web/pull/333)).
- El pre-deploy espera a que la base despierte antes de migrar ([#340](https://github.com/Dsantiagomj/ta-web/pull/340)).

## v1.8.2 (2026-12-07)

### Arreglos

- **«Necesitarás»:** los objetos que Torre escribe en las notas salen con su icono ([#329](https://github.com/Dsantiagomj/ta-web/pull/329)). Las recetas se quedan como notas ([#330](https://github.com/Dsantiagomj/ta-web/pull/330)), sin perder ingredientes ni sacar objetos de misión ([#332](https://github.com/Dsantiagomj/ta-web/pull/332)).

## v1.8.1 (2026-12-06)

### Arreglos

- «Necesitarás» no repite en texto los objetos que ya salen con icono ([#328](https://github.com/Dsantiagomj/ta-web/pull/328)).

## v1.8.0 (2026-12-06)

### Nuevo

- Las checklists de un solo Dofus enseñan también los Dofus de su camino ([#327](https://github.com/Dsantiagomj/ta-web/pull/327)).

### Interno

- La base de dev duerme con su web ([#326](https://github.com/Dsantiagomj/ta-web/pull/326)).

## v1.7.2 (2026-12-06)

### Arreglos

- El buscador de `/metalogros` encuentra cada misión y cada guía publicada ([#324](https://github.com/Dsantiagomj/ta-web/pull/324)).

### Interno

- La tarea de copias borra por número de copias, no por fecha: un fallo repetido nunca deja sin ninguna ([#323](https://github.com/Dsantiagomj/ta-web/pull/323)).

## v1.7.1 (2026-12-04)

### Arreglos

- Las misiones de alineamiento vuelven a llevar su número ([#321](https://github.com/Dsantiagomj/ta-web/pull/321)), y la sangría de una lista numerada crece con sus cifras ([#322](https://github.com/Dsantiagomj/ta-web/pull/322)).

### Interno

- La tarea de copias limpia antes de volcar, con una restauración probada ([#319](https://github.com/Dsantiagomj/ta-web/pull/319)). Neon queda retirado ([#320](https://github.com/Dsantiagomj/ta-web/pull/320)).

## v1.7.0 (2026-12-04)

### Nuevo

- **Checklists:** cada prerrequisito es una tarjeta con icono, zona y guía ([#312](https://github.com/Dsantiagomj/ta-web/pull/312)), y «Objetos» tiene buscador ([#315](https://github.com/Dsantiagomj/ta-web/pull/315)).

### Arreglos

- La caché de la checklist recorta los iconos de logro de los prerrequisitos ([#318](https://github.com/Dsantiagomj/ta-web/pull/318)).

### Interno

- **La base pasa de Neon a un Postgres 17 en Railway,** por la red privada ([#313](https://github.com/Dsantiagomj/ta-web/pull/313), [#317](https://github.com/Dsantiagomj/ta-web/pull/317)), con un `pg_dump` diario en su propio volumen ([#316](https://github.com/Dsantiagomj/ta-web/pull/316)).
- Dependencias: `cross-spawn` 7.1.2 ([#309](https://github.com/Dsantiagomj/ta-web/pull/309)), `ws` 8.23.1 ([#308](https://github.com/Dsantiagomj/ta-web/pull/308)) y `glob` 13.0.7 ([#268](https://github.com/Dsantiagomj/ta-web/pull/268)).

## v1.6.2 (2026-12-03)

### Interno

- El servidor responde 403 a los rastreadores bloqueados, salvo en `/robots.txt` ([#311](https://github.com/Dsantiagomj/ta-web/pull/311)).

## v1.6.1 (2026-12-03)

### Interno

- Railway arranca Next sin pnpm, la CDN queda declarada en `.railway/railway.ts` y `robots.txt` bloquea cuatro rastreadores más ([#310](https://github.com/Dsantiagomj/ta-web/pull/310)).

## v1.6.0 (2026-12-03)

### Nuevo

- **Checklists:** una misión hecha se ve conseguida, en verde, y su aviso deja deshacerla ([#297](https://github.com/Dsantiagomj/ta-web/pull/297), [#305](https://github.com/Dsantiagomj/ta-web/pull/305)).
- **Panel de escritura:** piezas comunes que explican cada formulario ([#298](https://github.com/Dsantiagomj/ta-web/pull/298)), aplicadas a las guías de Dofus ([#299](https://github.com/Dsantiagomj/ta-web/pull/299)), los metalogros ([#300](https://github.com/Dsantiagomj/ta-web/pull/300)), las páginas ([#301](https://github.com/Dsantiagomj/ta-web/pull/301)), las misiones de DofusDB ([#302](https://github.com/Dsantiagomj/ta-web/pull/302)) y las checklists, que se escriben por pestañas y enseñan cómo queda cada paso ([#303](https://github.com/Dsantiagomj/ta-web/pull/303)). La guía del panel lo recoge ([#304](https://github.com/Dsantiagomj/ta-web/pull/304)).

### Mejoras

- La CDN guarda cada página una hora en vez de diez minutos ([#307](https://github.com/Dsantiagomj/ta-web/pull/307)).
- El servidor limita las arenas de `malloc` y ocupa menos memoria ([#306](https://github.com/Dsantiagomj/ta-web/pull/306)).

## v1.5.0 (2026-12-03)

### Nuevo

- En una checklist, el texto de un paso puede enlazar una guía de misión que no está en DofusDB ([#295](https://github.com/Dsantiagomj/ta-web/pull/295)).

### Mejoras

- Las imágenes salen directas de R2 por el dominio de medios, sin pasar por el servidor ([#294](https://github.com/Dsantiagomj/ta-web/pull/294)).
- Lo leído de la base dura un día en caché, y tres rastreadores quedan fuera ([#293](https://github.com/Dsantiagomj/ta-web/pull/293)).

### Arreglos

- Una corrección de Torre o «Traer ahora» caducan las páginas al momento ([#296](https://github.com/Dsantiagomj/ta-web/pull/296)).

## v1.4.0 (2026-12-02)

### Nuevo

- **Panel de Torre:** editor visual de las misiones y las vías de un logro ([#283](https://github.com/Dsantiagomj/ta-web/pull/283)), menú por tareas y buscador con Ctrl K ([#284](https://github.com/Dsantiagomj/ta-web/pull/284)), la guía dice en qué paso de su logro va su misión ([#285](https://github.com/Dsantiagomj/ta-web/pull/285)), columnas «Misiones con guía» y «Logro» en las listas ([#286](https://github.com/Dsantiagomj/ta-web/pull/286)) y aspecto propio ([#287](https://github.com/Dsantiagomj/ta-web/pull/287)).

### Mejoras

- **Páginas estáticas:** las públicas se guardan una vez (ISR) y las sirve la CDN; el tema se resuelve en el navegador ([#289](https://github.com/Dsantiagomj/ta-web/pull/289)).
- **Consultas más pequeñas:** el menú de Dofus y las checklists dejan de leer tablas enteras ([#288](https://github.com/Dsantiagomj/ta-web/pull/288)), y los metalogros, de arrastrar sus guías ([#290](https://github.com/Dsantiagomj/ta-web/pull/290)).
- Las imágenes se guardan un día en el navegador y en la CDN ([#282](https://github.com/Dsantiagomj/ta-web/pull/282)).

### Arreglos

- La búsqueda del panel lee todas las guías, no solo las primeras mil ([#291](https://github.com/Dsantiagomj/ta-web/pull/291)).

### Interno

- Dev duerme sin tráfico y lee las imágenes de producción en solo lectura ([#281](https://github.com/Dsantiagomj/ta-web/pull/281)).

## v1.3.0 (2026-12-02)

### Nuevo

- **Vías:** un logro que se divide enseña cada camino con sus misiones y sus objetos ([#280](https://github.com/Dsantiagomj/ta-web/pull/280)).

### Arreglos

- Una fila de misiones alternativas enlaza su guía si todas llevan a la misma ([#279](https://github.com/Dsantiagomj/ta-web/pull/279)).

## v1.2.0 (2026-12-02)

### Nuevo

- En una checklist, cada misión y cada logro citados llevan su icono y su enlace ([#278](https://github.com/Dsantiagomj/ta-web/pull/278)).
- En una guía de Dofus, la ficha se queda a la vista al bajar ([#277](https://github.com/Dsantiagomj/ta-web/pull/277)).

### Mejoras

- La letra de las checklists baja un punto y los resaltados pierden el subrayado ([#276](https://github.com/Dsantiagomj/ta-web/pull/276)).

### Arreglos

- La casilla de un objeto se marca al pulsarla: el área de copiar el nombre la tapaba ([#275](https://github.com/Dsantiagomj/ta-web/pull/275)).

## v1.1.1 (2026-12-02)

### Arreglos

- **Checklists:** un paso con todo terminado en otra checklist sale hecho ([#272](https://github.com/Dsantiagomj/ta-web/pull/272)) y sigue a sus misiones si se desmarcan ([#274](https://github.com/Dsantiagomj/ta-web/pull/274)). La guía de una misión se abre en otra pestaña ([#273](https://github.com/Dsantiagomj/ta-web/pull/273)).

## v1.1.0 (2026-12-02)

### Nuevo

- El Ocre vuelve al selector como quinto tema ([#270](https://github.com/Dsantiagomj/ta-web/pull/270)).

## v1.0.2 (2026-12-02)

### Arreglos

- Cada Dofus de la franja «Dofus del camino» abre su propio paso ([#271](https://github.com/Dsantiagomj/ta-web/pull/271)).

## v1.0.1 (2026-12-02)

### Arreglos

- En el ordenador, la rueda sobre los pasos de una checklist sigue con la página al llegar al final ([#269](https://github.com/Dsantiagomj/ta-web/pull/269)).

### Interno

- El plan del cambio de dominio, al día ([#267](https://github.com/Dsantiagomj/ta-web/pull/267)).

## v1.0.0 (2026-12-01)

La primera versión en `torrentearcano.com`. Sustituye a la web de Squarespace y a las checklists de `silvestre-checklist`: guías de misión, metalogros, guías de los Dofus y checklists con progreso en el navegador, sobre Next.js y Payload, con las direcciones de siempre. Esto es lo que entró desde la v0.2.0.

### Nuevo

- **Checklist de progresión del nivel 1 al 200:** la lista de pasos admite tramos ([#252](https://github.com/Dsantiagomj/ta-web/pull/252)), y la importación ([#253](https://github.com/Dsantiagomj/ta-web/pull/253)) ancla cada paso a sus misiones ([#254](https://github.com/Dsantiagomj/ta-web/pull/254)), sus paradas y su «Necesitarás» ([#255](https://github.com/Dsantiagomj/ta-web/pull/255)), con el texto final ([#256](https://github.com/Dsantiagomj/ta-web/pull/256)).
- **El directo de Torre:** una franja fina bajo la cabecera de la portada ([#260](https://github.com/Dsantiagomj/ta-web/pull/260)).
- El dominio sin `www` va a `www` con un 301 ([#265](https://github.com/Dsantiagomj/ta-web/pull/265)).

### Mejoras

- La portada y el panel de Dofus enseñan tres checklists ([#259](https://github.com/Dsantiagomj/ta-web/pull/259)).
- Las capturas muy pequeñas o muy anchas salen a su tamaño, sin estirarse ([#261](https://github.com/Dsantiagomj/ta-web/pull/261)).

### Arreglos

- La caché de una checklist guarda solo lo que pinta, por debajo de los 2 MB que admite Next ([#257](https://github.com/Dsantiagomj/ta-web/pull/257)).
- La coordenada que cierra la frase de una lista también va sobre su captura ([#250](https://github.com/Dsantiagomj/ta-web/pull/250)).
- «Necesitarás» de la progresión, sin seguidores ni bendiciones ([#262](https://github.com/Dsantiagomj/ta-web/pull/262)).

### Interno

- **Redirecciones:** herramienta para corregir las direcciones que perdieron la «ñ» sin romper las viejas ([#248](https://github.com/Dsantiagomj/ta-web/pull/248)), los esbozos que Torre ya escribió ([#263](https://github.com/Dsantiagomj/ta-web/pull/263)), y el mapa de direcciones contra producción ([#266](https://github.com/Dsantiagomj/ta-web/pull/266)).
