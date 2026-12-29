import { postgresAdapter, type PostgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { es } from '@payloadcms/translations/languages/es'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { AchievementCategories } from './collections/AchievementCategories'
import { AchievementGroups } from './collections/AchievementGroups'
import { AchievementPages } from './collections/AchievementPages'
import { Checklists } from './collections/Checklists'
import { ClassPages } from './collections/ClassPages'
import { Achievements } from './collections/Achievements'
import { DofusGuides } from './collections/DofusGuides'
import { DungeonPages } from './collections/DungeonPages'
import { Dungeons } from './collections/Dungeons'
import { AlmanaxDays } from './collections/AlmanaxDays'
import { GameDataRefreshes } from './collections/GameDataRefreshes'
import { Items } from './collections/Items'
import { Media } from './collections/Media'
import { Monsters } from './collections/Monsters'
import { Npcs } from './collections/Npcs'
import { Pages } from './collections/Pages'
import { SubAreas } from './collections/SubAreas'
import { QuestGuides } from './collections/QuestGuides'
import { Redirects } from './collections/Redirects'
import { withRestLimits } from './collections/rest-limits'
import { Quests } from './collections/Quests'
import { Users } from './collections/Users'
import { BetaTesters } from './collections/BetaTesters'
import { gameItemPickEndpoint, gameItemSearchEndpoint } from './endpoints/game-items'
import { dofusDbValuesEndpoint } from './endpoints/dofusdb-values'
import { gameDataRefreshEndpoint } from './endpoints/game-data-refresh'
import { panelSearchEndpoint } from './endpoints/panel-search'
import { ChecklistsIndex } from './globals/ChecklistsIndex'
import { DofusGuidesIndex } from './globals/DofusGuidesIndex'
import { IndexTexts } from './globals/IndexTexts'
import { Navigation } from './globals/Navigation'
import { Ads } from './globals/Ads'
import { SiteSettings } from './globals/SiteSettings'
import { searchIndexEndpoint } from './endpoints/search-index'
import { withPanelDescriptions } from './lib/admin/panel-guide'
import { panelStrings } from './lib/admin/strings'
import { resolveDatabaseUrl, shouldPushSchema } from './lib/db/database-url'
import { withCatalogIndexes } from './lib/game-data/name-key'
import { SITE_LOCALE } from './lib/site/locale'
import { panelAuth } from './lib/site/panel-host'
import { mediaStorage } from './lib/media/storage'
import { withMemberTables } from './lib/members/schema'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
// Con PANEL_URL, el panel tiene su propio origen (src/lib/site/panel-host.ts): los enlaces de
// los correos del panel salen de serverURL y la sesión solo vale si la petición viene de él.
const { serverURL, csrf } = panelAuth(process.env)

export default buildConfig({
  admin: {
    user: Users.slug,
    // Sin Gravatar: Payload pediría el avatar a gravatar.com con el hash del correo de cada
    // cuenta, un dato personal de las editoras en un tercero (SEC-2; tests/e2e/panel-csp.spec.ts).
    avatar: 'default',
    importMap: {
      baseDir: path.resolve(dirname),
    },
    dateFormat: panelStrings.dateFormat,
    // La marca de Torrente Arcano en lugar de la de Payload (src/components/admin/PanelBrand.tsx).
    meta: {
      titleSuffix: panelStrings.titleSuffix,
      icons: [
        { rel: 'icon', type: 'image/png', sizes: '32x32', url: '/icon1.png' },
        { rel: 'icon', type: 'image/svg+xml', url: '/icon2.svg' },
        { rel: 'apple-touch-icon', url: '/apple-icon.png' },
      ],
    },
    components: {
      graphics: {
        Logo: '/components/admin/PanelBrand#PanelLogo',
        Icon: '/components/admin/PanelBrand#PanelIcon',
      },
      beforeLogin: ['/components/admin/PanelBrand#LoginWelcome'],
      // «Pendiente»: lo que Torre tiene a medias, en lugar de la cuadrícula de colecciones.
      views: {
        dashboard: { Component: '/components/admin/Dashboard#Dashboard' },
        // La «Guía del panel» (A-14), en /admin/guia, enlazada al final del menú (panel-nav).
        panelGuide: { Component: '/components/admin/PanelGuide#PanelGuide', path: '/guia' },
        // «Cuentas de la web» (ENT-2), en /admin/miembros: solo administradores, también en el
        // servidor (src/components/admin/members/actions.ts, src/lib/members/grants.ts).
        members: {
          Component: '/components/admin/members/MembersView#MembersView',
          path: '/miembros',
        },
        // «Cuentas por dispositivo», en /admin/dispositivos: solo administradores, también en el
        // servidor (src/components/admin/devices/actions.ts, src/lib/members/device-report.ts).
        devices: {
          Component: '/components/admin/devices/DevicesView#DevicesView',
          path: '/dispositivos',
        },
        // «Comentarios» (CMT-4), en /admin/comentarios: la cola de moderación. Para un
        // administrador o una cuenta con «Moderar comentarios», también en el servidor
        // (src/components/admin/comments/actions.ts, moderation.ts).
        comments: {
          Component: '/components/admin/comments/CommentsView#CommentsView',
          path: '/comentarios',
        },
      },
      // El menú por tarea (S1), con el buscador del panel y la guía al final, en lugar del de Payload.
      Nav: '/components/admin/panel-nav/PanelNav#PanelNav',
      // Nombres para los controles de Payload que no los traen (A-21).
      providers: ['/components/admin/PanelA11y#PanelA11y'],
    },
  },
  // El orden es el del menú: primero el contenido de Torre, luego las imágenes, los datos
  // del juego (solo lectura) y las cuentas del panel. Cada grupo sale de `admin.group`.
  // Cada colección lleva arriba de su lista la línea de src/lib/admin/panel-guide.ts.
  // Cada colección lleva los topes de la API REST para quien lee sin cuenta del panel
  // (src/collections/rest-limits.ts): profundidad y documentos por página.
  collections: withRestLimits(
    withPanelDescriptions([
      QuestGuides,
      AchievementPages,
      AchievementGroups,
      DofusGuides,
      Checklists,
      Pages,
      ClassPages,
      DungeonPages,
      Media,
      Quests,
      Items,
      Monsters,
      Dungeons,
      Npcs,
      SubAreas,
      AchievementCategories,
      Achievements,
      AlmanaxDays,
      GameDataRefreshes,
      Redirects,
      Users,
      BetaTesters,
    ]),
  ),
  // La profundidad máxima de cualquier lectura, también del local API: la más honda que hace el
  // servidor (los textos del sitio, src/lib/site-copy/queries.ts). Payload trae 10.
  maxDepth: 3,
  globals: [DofusGuidesIndex, ChecklistsIndex, SiteSettings, IndexTexts, Navigation, Ads],
  editor: lexicalEditor({ admin: { placeholder: panelStrings.editorPlaceholder } }),
  // /api/health y /api/ready no están aquí: son rutas propias (src/app/(frontend)/api), porque
  // Payload no se inicia con la base caída y tienen que responder también entonces.
  // GET /api/search/guides, el índice de la búsqueda de la cabecera.
  // GET /api/dofusdb-values/…, lo que da DofusDB para las notas del panel de logros.
  // GET /api/game-items/search?q= y POST /api/game-items/pick, el selector de los campos de objeto
  // del panel (solo cuentas del panel).
  // POST /api/game-data/refresh, el botón «Traer ahora» de «Refrescos de datos».
  // GET /api/panel-search?q=, el buscador del menú del panel (solo cuentas del panel).
  endpoints: [
    searchIndexEndpoint,
    dofusDbValuesEndpoint,
    gameItemSearchEndpoint,
    gameItemPickEndpoint,
    gameDataRefreshEndpoint,
    panelSearchEndpoint,
  ],
  // Panel en español.
  // Algunas palabras de Payload cambian: el estado de la cabecera dice si lo guardado ya está
  // en la web, de tú (src/lib/admin/strings.ts).
  i18n: {
    fallbackLanguage: 'es',
    supportedLanguages: { es },
    translations: { es: panelStrings.translations },
  },
  // Solo español al lanzar; los campos traducibles llevan `localized: true`
  // para que un segundo idioma sea una traducción y no una reescritura.
  localization: {
    locales: [{ code: SITE_LOCALE, label: 'Español' }],
    defaultLocale: SITE_LOCALE,
    fallback: true,
  },
  ...(serverURL ? { serverURL, csrf } : {}),
  secret: process.env.PAYLOAD_SECRET || '',
  // Nada lo usa (el panel va por REST y acciones de servidor): sus rutas responden 404.
  graphQL: { disable: true },
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    migrationDir: path.resolve(dirname, 'migrations'),
    push: shouldPushSchema(process.env),
    // Las tablas de cuentas de miembros (src/lib/members/schema.ts) no son colecciones:
    // entran aquí para que el push y las migraciones las conozcan.
    // Los índices del catálogo que Payload no pone (src/lib/game-data/name-key.ts), también.
    afterSchemaInit: [withMemberTables, withCatalogIndexes],
    pool: {
      connectionString: resolveDatabaseUrl(process.env),
      // Las que abre cada proceso, como mucho. Es lo que pg trae por defecto, escrito aquí para
      // que se vea: durante un despliegue conviven dos webs, y game-data y el respaldo abren las suyas.
      max: 10,
      // Conseguir una conexión nunca espera sin límite, aunque la base esté colgada
      connectionTimeoutMillis: 5000,
      // pg retira el manejador del pool mientras Drizzle tiene la conexión prestada.
      // El dueño de la transacción propaga el fallo y libera el cliente; pg descarta
      // los clientes no consultables al liberarlos. No reintentamos la transacción.
      onConnect: (client) => {
        client.on('error', (error) => {
          console.error('Conexión de Postgres prestada perdida:', error)
        })
      },
    },
  }),
  // Una conexión inactiva que se cae (un reinicio de la base o un corte de red) se registra y el pool la
  // sustituye; sin este manejador, el error tumbaría el proceso
  onInit: async (payload) => {
    ;(payload.db as unknown as PostgresAdapter).pool.on('error', (error) => {
      payload.logger.error({ err: error }, 'Conexión de Postgres perdida en el pool')
    })
  },
  sharp,
  plugins: [mediaStorage()],
})
