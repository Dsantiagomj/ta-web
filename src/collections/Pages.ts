import { CalloutBlock } from '../blocks/CalloutBlock'
import { FightBlock } from '../blocks/FightBlock'
import { ImageBlock } from '../blocks/ImageBlock'
import { RichTextBlock } from '../blocks/RichTextBlock'
import { StepBlock } from '../blocks/StepBlock'
import { TableBlock } from '../blocks/TableBlock'
import { VideoBlock } from '../blocks/VideoBlock'
import { pagePreview } from '../lib/admin/live-preview'
import { sitePageStrings } from '../lib/pages/strings'
import { pageAdminStrings as t } from '../lib/site-pages/admin-strings'
import { docContextField, pageEditorTabs, seoGroup } from '../lib/site-pages/editor'
import { stateField } from './achievement-fields'
import { planPagesDelete } from './bulk-delete'
import { refuseReferencedDelete } from './delete-guard'
import { adminOrNotImported } from './editorial-access'
import { validateOptionalUrl } from './Media'
import { validateSlug } from './QuestGuides'
import { importSnapshotField, publishedCollection } from './published-collection'
import { pagesRevalidation } from './revalidate-guides'
import { copySlugOnDuplicate } from './root-slug'
import { SLUG_LABEL, slugAdmin } from './slug-field'

const s = sitePageStrings.admin

// Las páginas sueltas de Torre (backlog B-09): emotes, cómo llegar a un sitio y los textos
// legales, en /<slug> con los bloques de las guías de misión. Como las checklists, mientras
// están En preparación su dirección lleva a su página de Squarespace (`legacyHref`).
export const Pages = publishedCollection({
  slug: 'pages',
  labels: { singular: 'Página', plural: 'Páginas' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'state', '_status', 'updatedAt'],
    listSearchableFields: ['title', 'slug'],
    // La página pública en el panel, borrador incluido, como las guías.
    ...pagePreview,
  },
  // Lo importado de Squarespace solo lo borra un administrador (backlog A-15).
  canDelete: adminOrNotImported('importSnapshot'),
  revalidation: pagesRevalidation,
  // Una página con otras dentro no se borra, tampoco un administrador, salvo que se borren todas
  // juntas, en lote.
  beforeOperation: [planPagesDelete],
  beforeDelete: [refuseReferencedDelete('pages')],
  fields: [
    docContextField(t.context.page.kind, t.context.page.where, [
      { text: '{path}', path: '/{slug}' },
    ]),
    // Pestañas sin nombre: solo ordenan el formulario; los datos se guardan igual (A-22).
    pageEditorTabs({
      fields: [
        {
          name: 'title',
          label: 'Título',
          type: 'text',
          required: true,
          localized: true,
          admin: { description: s.titleDescription },
        },
        {
          name: 'body',
          label: 'Contenido',
          labels: { singular: 'Bloque', plural: 'Bloques' },
          type: 'blocks',
          admin: { description: s.bodyDescription },
          blocks: [
            RichTextBlock,
            ImageBlock,
            VideoBlock,
            CalloutBlock,
            FightBlock,
            TableBlock,
            StepBlock,
          ],
        },
        {
          // La página bajo la que cuelga: solo sale en las migas, la dirección sigue siendo /<slug>.
          name: 'parent',
          label: t.parent.label,
          type: 'relationship',
          relationTo: 'pages',
          // Una página no es su propia superior.
          filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
          admin: { description: t.parent.help },
        },
        seoGroup(),
      ],
      where: ['parent'],
      whereHelp: t.tabs.whereHelp,
      preview: { parentCollection: 'pages' },
      legacyHref: {
        name: 'legacyHref',
        label: 'Enlace en Squarespace',
        type: 'text',
        validate: validateOptionalUrl,
        admin: {
          condition: (data) => data?.state === 'preparing',
          description: s.legacyHrefDescription,
        },
      },
    }),
    {
      // Sin traducir: la URL es la misma en todos los idiomas. Comparte /<slug> con las guías.
      // En la barra lateral: es obligatoria y nada la rellena, así que una página nueva la pide
      // a la vista, no escondida en otra pestaña.
      name: 'slug',
      label: SLUG_LABEL,
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: validateSlug,
      hooks: { beforeDuplicate: [copySlugOnDuplicate] },
      admin: slugAdmin(s.slugDescription),
    },
    { ...stateField, admin: { ...stateField.admin, description: s.stateDescription } },
    importSnapshotField(),
  ],
})
