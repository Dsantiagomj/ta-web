// Los textos legales del tablero de anuncios que aprobó el dueño el 2026-12-23 (docs/legal/), tal
// como los escribe la migración 20261223_184500_legal_texts_board. Congelados con ella, igual que
// ./content.ts: parten de lo que publicó esa.
import type { LegalTexts } from './types'

export const BOARD_TEXTS: LegalTexts = {
  publishedDate: '23 de diciembre de 2026',
  pages: [
    {
      slug: 'politica-de-privacidad',
      insertions: [
        {
          after:
            'Los moderadores ven los comentarios, el nombre con el que se publican y los reportes que reciben, sin saber quién hizo cada reporte. Tres reportes ocultan un comentario hasta que un moderador lo revisa. No escribas en un comentario datos personales tuyos ni de otras personas.',
          before: 'Panel de administración',
          heading: 'Si usas el tablero de anuncios',
          paragraphs: [
            [
              'Los ',
              { bold: 'anuncios' },
              ' los puede leer cualquiera que haya iniciado sesión. Muestran tu personaje: su nombre, su clase, su nivel y su servidor. No mostramos nunca tu correo ni el nombre de tu cuenta.',
            ],
            [
              'Una ',
              { bold: 'conversación' },
              ' la leen quien publicó el anuncio y todas las personas que respondieron, no solo aquella a la que contestas. Un mensaje enviado no se puede borrar suelto: se borra con el anuncio o con tu cuenta, o si lo borra un moderador.',
            ],
            [
              'Los moderadores no leen las conversaciones. Solo ven lo que alguien reporta y, si es un mensaje, los dos anteriores y los dos siguientes, sin saber quién lo reportó. Tres reportes ocultan un anuncio o un mensaje hasta que un moderador lo revisa. Si bloqueas a alguien, no se lo decimos.',
            ],
            [
              'No compartas en el tablero tu contraseña ni datos personales, tuyos o de otras personas: teléfono, dirección, redes o lugar de estudio o trabajo.',
            ],
          ],
        },
        {
          after:
            'Para crear una cuenta hay que tener 14 años o más. Si eres menor de esa edad, pídele a tu madre, padre o tutor que lo gestione. Si descubrimos una cuenta de alguien menor de 14 años, la borramos. Si eres madre, padre o tutor y quieres que borremos datos de un menor, escríbenos.',
          before: '10. Seguridad',
          paragraphs: [
            [
              'En el tablero de anuncios se escriben miembros que no se conocen, y algunos pueden ser menores. Si alguien te incomoda o te pide datos personales, repórtalo y bloquéalo desde el menú de su mensaje.',
            ],
          ],
        },
      ],
      paragraphs: [
        {
          section: 'Panel de administración',
          before:
            'Quienes editan el contenido tienen un usuario con nombre, correo y clave cifrada. Es un acceso aparte del de los miembros. Los moderadores de comentarios son usuarios del panel con ese permiso.',
          find: 'Los moderadores de comentarios son',
          replace: 'Los moderadores de los comentarios y del tablero son',
        },
      ],
      tables: [
        {
          section: 'Si creas una cuenta',
          before: '50dd5066f4b6c7b4212b8096f3bbf104e9aaddc2e7734f096dce1178dab75185',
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
            [
              'Personajes: nombre y, si los eliges, clase, sexo, servidor y nivel',
              'Organizar tu progreso y, si usas el tablero, decir con quién juegas',
            ],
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
              'Anuncios del tablero: para qué buscas gente y cuánta falta, el texto, el personaje con el que publicas, quién se sumó y las fechas',
              'Mostrarlos a quienes tienen cuenta, para que encuentres con quién jugar',
            ],
            [
              'Mensajes del tablero: el texto, el personaje con el que escribes y la fecha',
              'Mostrarlos a quienes están en esa conversación',
            ],
            [
              'Conversaciones del tablero en las que estás y cuándo leíste cada una por última vez',
              'Avisarte de las respuestas nuevas',
            ],
            [
              'Personas que bloqueas en el tablero y la fecha',
              'Que no veas lo suyo ni esa persona lo tuyo',
            ],
            [
              'Reportes que haces de un comentario, un anuncio o un mensaje: cuál, el motivo y la fecha',
              'Moderar los comentarios y el tablero',
            ],
            [
              'Bloqueo para comentar y para publicar y responder en el tablero, si un moderador lo decide',
              'Impedir que vuelvas a hacerlo',
            ],
            [
              'Bloqueo de la cuenta, si lo decidimos por un abuso',
              'Impedir que se vuelva a entrar con ella',
            ],
          ],
        },
        {
          section: '3. Para qué usamos los datos y con qué base legal',
          before: '06e6a2e72a851b8cee6a707acfd4b08ff078b57d6f529d970b157b27527b9011',
          after: [
            ['Finalidad', 'Base legal (RGPD, art. 6)'],
            [
              'Crear y mantener tu cuenta, sincronizar tu progreso, enviarte correos de verificación y de recuperación',
              'Ejecución del servicio que pides (art. 6.1.b)',
            ],
            [
              'Seguridad: límites de uso, protección contra bots, registro de sesiones, detección de errores',
              'Interés legítimo en proteger el sitio y las cuentas (art. 6.1.f)',
            ],
            [
              'Publicar tus comentarios en la guía',
              'Ejecución del servicio que pides (art. 6.1.b)',
            ],
            [
              'Publicar tus anuncios del tablero y hacer llegar tus mensajes',
              'Ejecución del servicio que pides (art. 6.1.b)',
            ],
            [
              'Moderar los comentarios y el tablero: revisar reportes, ocultar o borrar lo reportado y bloquear cuentas',
              'Interés legítimo en mantener un sitio respetuoso y libre de abusos (art. 6.1.f)',
            ],
            [
              'Estadísticas de visitas y de uso sin cookies',
              'Interés legítimo en saber qué páginas sirven (art. 6.1.f)',
            ],
            [
              'Mostrar y medir anuncios, y personalizarlos',
              'Tu consentimiento, que te pide el mensaje de Google en el EEE, el Reino Unido y Suiza (art. 6.1.a)',
            ],
            [
              'Cargar el reproductor de YouTube',
              'Tu consentimiento al pulsar reproducir (art. 6.1.a)',
            ],
            ['Entrar con Google o Discord', 'Tu consentimiento al elegir ese método (art. 6.1.a)'],
          ],
        },
        {
          section: '6. Cuánto tiempo los conservamos',
          before: '15f3b7b685f024feadf9c91ab69a4e597bcd9037368f4ddb23d712ae8a29c47b',
          after: [
            ['Dato', 'Plazo'],
            [
              'Datos de la cuenta, personajes, imagen, progreso, planificador, notas, guías guardadas y grupos',
              'Mientras tengas la cuenta. Si la borras, se borran en ese momento, también tus anuncios y mensajes del tablero, aunque estén reportados',
            ],
            [
              'Importaciones de progreso',
              '30 días, mientras puedes deshacerlas. Después se borran',
            ],
            ['Comentarios', 'Hasta que los borres tú o un moderador, o borres tu cuenta'],
            [
              'Anuncios del tablero y sus conversaciones',
              'Un anuncio dura 3 días desde que lo publicas o lo renuevas. Su conversación se puede leer 7 días más y después se borra todo. Si borras el anuncio, se borra en ese momento con su conversación, salvo que haya algo reportado sin revisar',
            ],
            [
              'Anuncios y mensajes del tablero reportados',
              'Hasta que un moderador los revise y, como mucho, 30 días más del plazo anterior, aunque quien publicó el anuncio lo borre. Mientras tanto, si ya se borró o terminó, solo los ven los moderadores',
            ],
            [
              'Personas que bloqueas en el tablero',
              'Hasta que las desbloqueas, o una de las dos cuentas se borra',
            ],
            ['Reportes que haces', 'Hasta que se borra lo reportado o tu cuenta'],
            [
              'Bloqueo para comentar y para publicar y responder en el tablero, y bloqueo de la cuenta',
              'Mientras exista tu cuenta',
            ],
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
          before: '7902df8d99807cd2129088ed5a6ad4cc77f0dc5a12de872b98d7a1a5e2b2af2b',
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
              'ta-web:tablero-borradores',
              'Almacenamiento de la pestaña, solo si escribes en el tablero',
              'Guardar lo que escribes y aún no envías',
              'Hasta que lo envías, cierras la pestaña o cierras sesión',
            ],
            [
              'ta-web:tablero-vuelta',
              'Almacenamiento de la pestaña, solo si abres el tablero desde un paso o una guía',
              'Recordar el sitio exacto del que venías, para volver a él',
              'Hasta que vuelves, cierras la pestaña o cierras sesión',
            ],
            [
              'ta-web:tablero-aviso',
              'Almacenamiento local, solo si alguien te responde en el tablero',
              'Recordar la última respuesta de la que te avisamos, para no repetir el aviso',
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
      paragraphs: [],
      tables: [
        {
          section: 'Almacenamiento del navegador',
          before: '52365d44a0c63cad5a0c4fa4521faa176777e41861e95eab78052aa6bf91c023',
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
              'ta-web:tablero-borradores (almacenamiento de la pestaña)',
              'Solo si escribes en el tablero de anuncios. Guarda lo que escribes y aún no envías',
              'Hasta que lo envías, cierras la pestaña o cierras sesión',
            ],
            [
              'ta-web:tablero-vuelta (almacenamiento de la pestaña)',
              'Solo si abres el tablero desde un paso o una guía. Recuerda el sitio exacto del que venías, para volver a él',
              'Hasta que vuelves, cierras la pestaña o cierras sesión',
            ],
            [
              'ta-web:tablero-aviso',
              'Solo si alguien te responde en el tablero. Recuerda la última respuesta de la que te avisamos, para no repetir el aviso',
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
  ],
}
