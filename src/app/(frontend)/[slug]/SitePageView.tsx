import { GuideSections } from '@/components/game/GuideBody'
import { PageEnhancements } from '@/components/game/PageEnhancements'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { JsonLd } from '@/components/site/JsonLd'
import { isLegalPage, legalTabs } from '@/components/site/legal/legal-tabs'
import { LegalStyle } from '@/components/site/legal/LegalStyle'
import { LegalTabs } from '@/components/site/legal/LegalTabs'
import { FoldedToc, SideToc } from '@/components/site/legal/PageToc'
import { type GuideContent, guideContent } from '@/lib/guides/page'
import { outlinePage } from '@/lib/pages/outline'
import { type PageNavItem, sitePageBreadcrumb, type SitePageDoc } from '@/lib/pages/page'
import { SITE_URL } from '@/lib/site/origin'

import { UpdatedDate } from '@/components/ui/UpdatedDate'
import { contentDate } from '@/lib/content-date/format'

import { LivePreviewRefresh } from './LivePreviewRefresh'

/** Con menos apartados, la página se ve casi entera y «En esta página» sobra. */
const MIN_HEADINGS = 3

/**
 * Una página suelta (DESIGN.md, Site page): la página plana de las guías de misión, con las
 * migas, el título y el cuerpo con los mismos bloques, sin cabecera de misión. La única isla
 * es la de las guías (copiar coordenadas, el vídeo y las capturas); la de la vista previa,
 * solo en /vista-previa/<slug>. Un texto legal se pinta en LegalPage.
 */
export function SitePageView({
  page,
  pages,
  preview,
}: {
  page: SitePageDoc
  /** Las páginas que enlaza el sitio (loadPageNav), para las pestañas de las legales. */
  pages: PageNavItem[]
  preview: boolean
}) {
  return (
    <div>
      {isLegalPage(page.slug) ? (
        <LegalPage page={page} pages={pages} />
      ) : (
        <main id="contenido" className="quest">
          <article>
            <Breadcrumb {...sitePageBreadcrumb(page, SITE_URL)} />
            <PageHeader page={page} />
            <PageBody content={guideContent(page)} />
          </article>
        </main>
      )}
      <PageEnhancements />
      {preview && <LivePreviewRefresh />}
    </div>
  )
}

const PageHeader = ({ page }: { page: SitePageDoc }) => (
  <header className="qhead">
    <h1 className="qhead__title">{page.title}</h1>
    <UpdatedDate value={contentDate(page).modified} />
  </header>
)

const PageBody = ({ content }: { content: GuideContent }) => (
  <GuideSections content={content} introClassName="quest__intro" outroClassName="quest__outro" />
)

/**
 * Un texto legal: las pestañas entre ellos en vez de las migas (que siguen en el JSON-LD) y «En
 * esta página», plegado bajo el título o al lado del texto.
 */
function LegalPage({ page, pages }: { page: SitePageDoc; pages: PageNavItem[] }) {
  const tabs = legalTabs(pages, page.slug)
  const breadcrumb = sitePageBreadcrumb(page, SITE_URL)
  const { content, headings } = outlinePage(guideContent(page))
  const toc = headings.length >= MIN_HEADINGS
  return (
    <main id="contenido" className="quest">
      <LegalStyle />
      {tabs.length > 1 ? (
        <>
          <LegalTabs tabs={tabs} />
          <JsonLd data={breadcrumb.jsonLd} />
        </>
      ) : (
        <Breadcrumb {...breadcrumb} />
      )}
      <div className={toc ? 'lg-two' : undefined}>
        <article>
          <PageHeader page={page} />
          {toc && <FoldedToc headings={headings} />}
          <PageBody content={content} />
        </article>
        {toc && <SideToc headings={headings} />}
      </div>
    </main>
  )
}
