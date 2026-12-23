// Los textos legales que aprobó el dueño el 2026-12-23 (docs/legal/), tal como los escribe la
// migración 20261223_120000_legal_texts. Congelados con ella: un cambio posterior de los textos
// va en otra migración o en el panel, nunca aquí.

/** Un párrafo que cambia: su texto entero antes, y el trozo que se sustituye dentro de él. */
export interface ParagraphChange {
  /** El encabezado bajo el que está. */
  section: string
  before: string
  find: string
  replace: string
}

/** Una tabla que cambia: la única de su apartado. */
export interface TableChange {
  /** El encabezado bajo el que está. */
  section: string
  /** La huella de la tabla publicada (tableHash en ./plan.ts): si no coincide, no se toca. */
  before: string
  /** La tabla nueva entera; la primera fila son los encabezados. */
  after: readonly (readonly string[])[]
}

export interface LegalPage {
  slug: string
  tables: readonly TableChange[]
  paragraphs: readonly ParagraphChange[]
}

/** La fecha que llevan las dos páginas publicadas. */
export const PUBLISHED_DATE = '14 de diciembre de 2026'

export const LEGAL_PAGES: readonly LegalPage[] = [
  {
    slug: 'politica-de-privacidad',
    paragraphs: [],
    tables: [
      {
        section: 'Si creas una cuenta',
        before: 'a61e1c650fba88d6f2d22718f25ad56a04e75a6c8254cfe7fba32df179beb0fb',
        after: [
          ['Dato', 'Para qué'],
          ['Nombre, correo y si el correo está verificado', 'Identificarte y escribirte'],
          [
            'Imagen de cuenta: la que subas tú (la guardamos reducida y sin metadatos) o la foto que envíe Google o Discord si entras con ellos',
            'Mostrarla en tu cuenta',
          ],
          [
            'Clave, solo en forma de huella cifrada (hash). Nunca la guardamos en claro',
            'Entrar con correo y clave',
          ],
          [
            'Cuentas vinculadas (Google, Discord): identificador en ese servicio y los permisos y tokens que nos da',
            'Entrar con ese servicio',
          ],
          [
            'Sesiones: identificador, fecha de creación y caducidad, tu IP y tu navegador',
            'Mantenerte conectado y dejarte cerrar sesiones',
          ],
          [
            'Navegadores desde los que te registras o entras: una huella cifrada del código de ta-device y otra de tu IP, si fue el del registro, y la primera y la última vez',
            'Limitar cuántas cuentas se crean desde un mismo navegador y frenar abusos',
          ],
          [
            'Registros con correo que no crean una cuenta nueva: una huella cifrada del código de ta-device, otra del correo que escribiste y la fecha en que termina el plazo',
            'Limitar cuántos registros se hacen desde un mismo navegador y frenar abusos',
          ],
          [
            'Códigos de verificación y de cambio de clave o de correo, con su caducidad',
            'Verificar el correo y recuperar la cuenta',
          ],
          [
            'Contadores de límite de uso (IP y ruta, o una huella cifrada de tu correo)',
            'Frenar el abuso del registro y de los correos',
          ],
          ['Personajes: nombre y, si los eliges, clase, sexo y servidor', 'Organizar tu progreso'],
          [
            'Estado de Premium: origen, plan, estado y fin del periodo',
            'Activar las funciones de Premium',
          ],
          [
            'Progreso: misiones, pasos, objetos y almas, con la fecha de cada cambio',
            'Sincronizar tus checklists entre dispositivos',
          ],
          [
            'Planificador: los Dofus que eliges, las mazmorras que ya hiciste y los objetos que ya tienes, por personaje, con la fecha de cada cambio',
            'Sincronizar el planificador entre dispositivos',
          ],
          [
            'Importaciones de progreso: la fecha y cómo estaba antes cada dato que cambiaron',
            'Dejarte deshacer una importación',
          ],
          [
            'Notas que escribes en los pasos de las guías',
            'Mostrártelas en cualquier dispositivo. Solo las ves tú',
          ],
          [
            'Guías que guardas para leer sin conexión, y cuándo las guardaste y las abriste',
            'Mantener tu lista y avisarte cuando cambian',
          ],
          [
            'Grupos de checklists: quién los creó, qué personajes están y desde cuándo',
            'Compartir el avance de una checklist. Los demás del grupo ven tu personaje y los pasos que completaste en ella',
          ],
          [
            'Comentarios: el texto, la guía en la que lo escribes, la fecha de publicación y de edición, y si está publicado u oculto',
            'Publicarlos en la guía',
          ],
          [
            'Reportes que haces de un comentario: cuál, el motivo y la fecha',
            'Moderar los comentarios',
          ],
          ['Bloqueo para comentar, si un moderador lo decide', 'Impedir que vuelvas a comentar'],
          [
            'Bloqueo de la cuenta, si lo decidimos por un abuso',
            'Impedir que se vuelva a entrar con ella',
          ],
        ],
      },
      {
        section: '4. Quién recibe tus datos',
        before: 'cc43ea2d1be626966fc54a8fbbbb245f7b3b0e6f5a4ec58f2e807d98e64ad480',
        after: [
          ['Proveedor', 'Para qué', 'Qué recibe'],
          [
            'Railway',
            'Alojamiento de la web, de la base de datos (cuentas, personajes y progreso) y de Umami; copias de seguridad',
            'Todo lo que guardamos en el apartado 2',
          ],
          [
            'Cloudflare',
            'Red, protección contra bots, alojamiento de imágenes, Turnstile (desafío anti-robots en el registro y en la recuperación de clave) y una segunda copia de seguridad de la base de datos',
            'Tu IP y los datos técnicos de la conexión; el resultado del desafío; en las copias, todo lo que guardamos en el apartado 2',
          ],
          [
            'Resend',
            'Envío de correos de verificación, recuperación y cambio de correo',
            'Tu correo y el enlace del mensaje',
          ],
          [
            'Sentry',
            'Registro de errores del servidor',
            'Datos técnicos del error, sin usuario ni IP',
          ],
          [
            'Google',
            'Inicio de sesión con Google; YouTube si pulsas reproducir; publicidad (AdSense) y su mensaje de consentimiento',
            'Para el inicio de sesión, tu nombre, correo, foto y si el correo está verificado. YouTube y AdSense, lo propio de una visita: IP, navegador, la página y sus cookies',
          ],
          [
            'flower-ads y Seedtag',
            'Publicidad',
            'Lo propio de una visita: IP, navegador, la página y sus cookies',
          ],
          ['Discord', 'Inicio de sesión con Discord', 'Tu identificador, nombre, correo y foto'],
        ],
      },
      {
        section: '6. Cuánto tiempo los conservamos',
        before: '81dc422924b0ee894b180213c23153f0aa9e8c7d25046d082099cd92b669b28e',
        after: [
          ['Dato', 'Plazo'],
          [
            'Datos de la cuenta, personajes, imagen, progreso, planificador, notas, guías guardadas y grupos',
            'Mientras tengas la cuenta. Si la borras, se borran en ese momento',
          ],
          ['Importaciones de progreso', '30 días, mientras puedes deshacerlas. Después se borran'],
          ['Comentarios', 'Hasta que los borres tú o un moderador, o borres tu cuenta'],
          ['Reportes que haces', 'Hasta que se borra el comentario reportado o tu cuenta'],
          ['Bloqueo para comentar y bloqueo de la cuenta', 'Mientras exista tu cuenta'],
          ['Sesiones', 'Hasta que cierras sesión o caducan (30 días desde tu último uso)'],
          ['Navegadores desde los que entras', 'Mientras tengas la cuenta'],
          [
            'Registros con correo que no crean una cuenta nueva',
            '30 días. Después se borran. Se borran antes si ese correo crea su cuenta desde el mismo navegador o si borras la cuenta que lo usa',
          ],
          ['Códigos de verificación y recuperación', 'Hasta que caducan o se usan'],
          [
            'Contadores de límite de uso',
            'Se reinician al terminar su ventana de tiempo, que dura de minutos a horas',
          ],
          [
            'Copias de seguridad',
            'Las 14 últimas copias diarias en Railway y las de los últimos 30 días en Cloudflare. Un dato borrado sale de todas las copias en un máximo de 35 días',
          ],
          ['Cookies de publicidad', 'Según cada red. Las de Google duran hasta 13 meses'],
          ['Estadísticas de Umami', 'Sin plazo fijo. Son recuentos que no identifican a nadie'],
          ['Registros del servidor y de la red', 'Según los plazos de Railway y Cloudflare'],
          ['Panel de administración', 'Mientras la persona edite el contenido'],
          ['Preferencias y progreso del navegador', 'Hasta que los borres desde tu navegador'],
        ],
      },
      {
        section: '8. Cookies y almacenamiento del navegador',
        before: 'b46b1ae7b296b56d5422fb9642fff3eb72027aa4ab8cfea7f4989a19e8ad03bc',
        after: [
          ['Nombre', 'Dónde', 'Para qué', 'Duración'],
          [
            'ta-mode, ta-theme',
            'Cookie',
            'Recordar tu modo claro u oscuro y tu tema, para que la página salga bien al cargar',
            '12 meses',
          ],
          [
            'payload-token, __prerender_bypass',
            'Cookie, solo para quienes editan en el panel',
            'Mantener la sesión del panel y ver la vista previa de los borradores',
            '2 horas y la duración de la sesión',
          ],
          [
            'ta-session (con prefijo __Secure- en https)',
            'Cookie, solo si inicias sesión',
            'Mantener tu sesión. No es accesible desde scripts (HttpOnly)',
            '30 días, que se renuevan con el uso',
          ],
          [
            'ta-session-data',
            'Cookie, solo si inicias sesión',
            'Apoyo de la sesión (copia breve para no consultar la base en cada página)',
            '5 minutos',
          ],
          [
            'ta-last-method',
            'Cookie, solo si inicias sesión',
            'Recordar si entraste con tu correo, con Google o con Discord, para señalar ese botón la próxima vez. No te identifica',
            '12 meses',
          ],
          [
            'ta-member',
            'Cookie, solo si has iniciado sesión alguna vez en este navegador',
            'Saber si puede haber una sesión abierta y hace falta consultar tu cuenta. Guarda un 1 o un 0: no te identifica ni da acceso a nada',
            '12 meses, que se renuevan con el uso. Sin sesión abierta, se borra o guarda un 0 durante 1 día',
          ],
          [
            'ta-premium',
            'Cookie, solo si tienes Premium',
            'Pintar tu tema de Premium desde el primer momento. Guarda un 1',
            '12 meses, que se renuevan con el uso. Se borra en la primera página que abres sin sesión o sin Premium',
          ],
          [
            'ta-device',
            'Cookie, si te registras, inicias sesión o empiezas a entrar con Google o Discord',
            'Identificar este navegador con un código al azar, para limitar cuántas cuentas se crean desde él y detectar abusos. No es accesible desde scripts (HttpOnly)',
            '400 días. No se borra al cerrar sesión ni al borrar la cuenta',
          ],
          [
            'better-auth.state (con prefijo __Secure- en https)',
            'Cookie, solo si entras con Google o Discord',
            'Comprobar que la vuelta desde ese servicio corresponde al inicio de sesión que empezaste aquí. No es accesible desde scripts (HttpOnly)',
            '5 minutos',
          ],
          [
            'ta-web:progress',
            'Almacenamiento local',
            'Tu progreso en las checklists',
            'Hasta que lo borres o cierres sesión',
          ],
          [
            'ta-web:planner y ta-web:planner: con el código de tu personaje',
            'Almacenamiento local',
            'Lo que marcas en el planificador: los Dofus que eliges, las mazmorras que ya hiciste y los objetos que ya tienes',
            'Hasta que lo borres. Lo de tus personajes se borra también al cerrar sesión, cuando ya está en tu cuenta',
          ],
          [
            'ta-web:notice-closed, ta-web:backup-at',
            'Almacenamiento local',
            'Recordar el aviso que cerraste y cuándo hiciste una copia de tu progreso',
            'Hasta que los borres',
          ],
          [
            'ta-web:progress-queue, ta-web:progress-sync, ta-web:progress-sync-lock',
            'Almacenamiento local, solo si inicias sesión',
            'Guardar los cambios de progreso que aún no llegaron al servidor, para no perderlos sin conexión, y evitar que dos pestañas los envíen a la vez',
            'Hasta que cierras sesión',
          ],
          [
            'ta-web:progress-guest',
            'Almacenamiento local, solo si inicias sesión',
            'Apartar el progreso que había en este navegador antes de entrar en tu cuenta, para devolverlo al salir',
            'Hasta que cierras sesión o lo importas',
          ],
          [
            'dofus-checklists:shared, las que acaban en _clean_v y un número (por ejemplo, dofus_nebuloso_clean_v1) y las que empiezan por el nombre de una checklist antigua (silvestre:, hielos:, global:, nebuloso:, todos: o cosecha:)',
            'Almacenamiento local, solo si usaste las checklists de nuestra web anterior en este navegador',
            'Guardar lo que marcaste en ellas. Esta web solo las lee, para pasar ese avance a tu progreso: no las crea, no las cambia y no las borra, tampoco al cerrar sesión',
            'Hasta que las borres en tu navegador',
          ],
          [
            'ta-web:character, ta-web:recent-characters',
            'Almacenamiento local, solo si inicias sesión',
            'Recordar tus personajes (nombre, servidor y clase), con cuál estás y los últimos que usaste',
            'Hasta que cierras sesión',
          ],
          [
            'ta-web:resume',
            'Almacenamiento local, solo si tienes Premium',
            'Recordar la última página y el paso de cada personaje, para «Seguir donde ibas»',
            'Hasta que cierras sesión',
          ],
          [
            'ta-encima:tamano y ta-encima: con el nombre de la guía',
            'Almacenamiento local, solo si usas «Encima del juego»',
            'Recordar el tamaño de la letra y el paso en el que quedaste en cada guía',
            'Hasta que cierras sesión',
          ],
          [
            'ta-web:offline',
            'Almacenamiento local, solo si guardas guías sin conexión',
            'Recordar qué guías tiene guardadas este dispositivo',
            'Hasta que cierras sesión o las quitas',
          ],
          [
            'ta-offline-pages-v1, ta-offline-assets-v1',
            'Caché del navegador, solo si guardas guías sin conexión',
            'Guardar esas guías y sus imágenes, para leerlas sin conexión. No contienen datos de tu cuenta',
            'Hasta que cierras sesión o las quitas',
          ],
          [
            'ta-panel-nav-folds',
            'Almacenamiento local, solo para quienes editan en el panel',
            'Recordar qué grupos del menú del panel dejaron plegados',
            'Hasta que lo borren',
          ],
          [
            'ta-web:entrar-correo',
            'Almacenamiento de la pestaña',
            'Recordar a qué correo enviamos el enlace de verificación, para mostrarlo en la pantalla de espera',
            'Hasta que cierras la pestaña',
          ],
        ],
      },
    ],
  },
  {
    slug: 'politica-de-cookies',
    paragraphs: [
      {
        section: 'Almacenamiento del navegador',
        before:
          'Estos datos se guardan en tu navegador. Si no tienes cuenta, no se envían al servidor. Si tienes cuenta, tu progreso se sincroniza con ella, como explica la política de privacidad.',
        find: 'tu progreso se sincroniza con ella',
        replace: 'tu progreso y tu planificador se sincronizan con ella',
      },
    ],
    tables: [
      {
        section: 'Cookies técnicas y de preferencias',
        before: '3e207456bd88152122a633793a8484e0d339778681af55a838c5b4ecae5d0717',
        after: [
          ['Nombre', 'Para qué', 'Duración'],
          [
            'ta-mode',
            'Recuerda si elegiste el modo claro o el oscuro. Solo se crea cuando cambias el modo',
            '12 meses',
          ],
          [
            'ta-theme',
            'Recuerda el tema de colores que elegiste. Solo se crea cuando cambias el tema',
            '12 meses',
          ],
          [
            'ta-session (con el prefijo __Secure- en https)',
            'Mantiene tu sesión si tienes cuenta. Solo se crea al iniciar sesión y no es accesible desde scripts',
            '30 días, que se renuevan con el uso',
          ],
          [
            'ta-session-data',
            'Copia breve de tu sesión, para no consultar la base de datos en cada página. Solo se crea al iniciar sesión',
            '5 minutos',
          ],
          [
            'ta-last-method',
            'Recuerda si entraste con tu correo, con Google o con Discord, para señalar ese botón la próxima vez. No te identifica',
            '12 meses',
          ],
          [
            'ta-member',
            'Indica si puede haber una sesión abierta en este navegador, para no consultar tu cuenta en cada página cuando no la hay. Solo guarda un 1 o un 0, no te identifica y no da acceso a tu cuenta. Solo se crea si has iniciado sesión alguna vez en este navegador',
            '12 meses, que se renuevan con el uso. Sin sesión abierta, se borra o guarda un 0 durante 1 día',
          ],
          [
            'ta-premium',
            'Indica que tienes Premium, para pintar tu tema desde el primer momento. Solo guarda un 1. Solo se crea si tienes Premium',
            '12 meses, que se renuevan con el uso. Se borra en la primera página que abres sin sesión o sin Premium',
          ],
          [
            'ta-device',
            'Identifica este navegador con un código al azar, para limitar cuántas cuentas se crean desde él y detectar abusos. Se crea al registrarte, al iniciar sesión o al empezar a entrar con Google o Discord. No es accesible desde scripts',
            '400 días. No se borra al cerrar sesión ni al borrar la cuenta; puedes borrarla desde tu navegador',
          ],
          [
            'better-auth.state (con el prefijo __Secure- en https)',
            'Comprueba que la vuelta desde Google o Discord corresponde al inicio de sesión que empezaste aquí. Solo se crea si entras con uno de ellos y no es accesible desde scripts',
            '5 minutos',
          ],
          [
            'payload-token',
            'Mantiene la sesión de quienes editan el sitio en el panel de administración. Los visitantes no la reciben',
            '2 horas',
          ],
          [
            '__prerender_bypass',
            'Permite a quienes editan el sitio ver la vista previa de los borradores. Los visitantes no la reciben',
            'Sesión',
          ],
        ],
      },
      {
        section: 'Almacenamiento del navegador',
        before: '465dddb8ebf2f91d11c92a406450adc26036d573b9f89f5da64b1208a6f4ad79',
        after: [
          ['Nombre', 'Para qué', 'Duración'],
          [
            'ta-mode y ta-theme',
            'Copia de tus preferencias de modo y tema, para recuperarlas si se borran las cookies',
            'Hasta que las borres',
          ],
          [
            'ta-web:progress',
            'Guarda el progreso que marcas en las checklists',
            'Hasta que lo borres o cierres sesión',
          ],
          [
            'ta-web:planner y ta-web:planner: con el código de tu personaje',
            'Guarda lo que marcas en el planificador: los Dofus que eliges, las mazmorras que ya hiciste y los objetos que ya tienes',
            'Hasta que lo borres. Lo de tus personajes se borra también al cerrar sesión, cuando ya está en tu cuenta',
          ],
          [
            'ta-web:backup-at',
            'Recuerda la fecha de la última copia de seguridad de tu progreso que descargaste',
            'Hasta que lo borres',
          ],
          [
            'ta-web:notice-closed',
            'Recuerda el aviso de la portada que cerraste, para no volver a mostrarlo',
            'Hasta que lo borres',
          ],
          [
            'ta-web:progress-queue, ta-web:progress-sync y ta-web:progress-sync-lock',
            'Solo con la sesión iniciada. Guardan los cambios de progreso que aún no llegaron al servidor, para no perderlos sin conexión, y evitan que dos pestañas los envíen a la vez',
            'Hasta que cierras sesión',
          ],
          [
            'ta-web:progress-guest',
            'Solo con la sesión iniciada. Aparta el progreso que había en este navegador antes de entrar en tu cuenta, para devolverlo al salir',
            'Hasta que cierras sesión o lo importas',
          ],
          [
            'dofus-checklists:shared, las que acaban en _clean_v y un número (por ejemplo, dofus_nebuloso_clean_v1) y las que empiezan por el nombre de una checklist antigua (silvestre:, hielos:, global:, nebuloso:, todos: o cosecha:)',
            'Solo si usaste las checklists de nuestra web anterior en este navegador. Guardan lo que marcaste en ellas. Esta web solo las lee, para pasar ese avance a tu progreso: no las crea, no las cambia y no las borra, tampoco al cerrar sesión',
            'Hasta que las borres en tu navegador',
          ],
          [
            'ta-web:character y ta-web:recent-characters',
            'Solo con la sesión iniciada. Recuerdan tus personajes (nombre, servidor y clase), con cuál estás y los últimos que usaste',
            'Hasta que cierras sesión',
          ],
          [
            'ta-web:resume',
            'Solo con Premium. Recuerda la última página y el paso de cada personaje, para «Seguir donde ibas»',
            'Hasta que cierras sesión',
          ],
          [
            'ta-encima:tamano y ta-encima: con el nombre de la guía',
            'Solo si usas «Encima del juego». Recuerdan el tamaño de la letra y el paso en el que quedaste en cada guía',
            'Hasta que cierras sesión',
          ],
          [
            'ta-web:offline',
            'Solo si guardas guías sin conexión. Recuerda qué guías tiene guardadas este dispositivo',
            'Hasta que cierras sesión o las quitas',
          ],
          [
            'ta-offline-pages-v1 y ta-offline-assets-v1 (caché del navegador)',
            'Solo si guardas guías sin conexión. Guardan esas guías y sus imágenes, para leerlas sin conexión. No contienen datos de tu cuenta',
            'Hasta que cierras sesión o las quitas',
          ],
          [
            'ta-panel-nav-folds',
            'Recuerda qué grupos del menú del panel dejaron plegados quienes editan el sitio. Los visitantes no lo reciben',
            'Hasta que lo borren',
          ],
          [
            'ta-web:entrar-correo (almacenamiento de la pestaña)',
            'Recuerda a qué correo enviamos el enlace de verificación, para mostrarlo en la pantalla de espera',
            'Hasta que cierras la pestaña',
          ],
        ],
      },
    ],
  },
]
