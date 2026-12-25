---
type: feature
title: Published-title links and links audit
description: How the public pages turn the names of published pages that Torre writes by hand into links (whole text nodes, titles inside a sentence and plain-text rows), how his links to his own site go straight to the final page or render as text when they lead nowhere, and the read-only pnpm links:audit crawler that reports what is still unlinked or broken in production.
tags: [links, frontend, rich-text, redirects, seo, scripts]
sources:
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-3afed8861dcfde25369bd3e5
    resource: repo://scripts/links-audit.ts
  - id: openwiki-source-fc0262398681de39c6798b1e
    resource: repo://scripts/links-audit/analyze.ts
  - id: openwiki-source-0aacab2b62ee9e1bea4d05a2
    resource: repo://scripts/links-audit/crawl.ts
  - id: openwiki-source-04ac5a05fe6bcbe380470ddf
    resource: repo://src/app/(frontend)/%5Bslug%5D/slug-page.tsx
  - id: openwiki-source-e662deaf5fc4b6bc8b7128a5
    resource: repo://src/app/(frontend)/site-data.ts
  - id: openwiki-source-6c5141b803eb1f150eb8e36d
    resource: repo://src/lib/achievements/page.ts
  - id: openwiki-source-a9d35f2b15b7ce3b8ca33963
    resource: repo://src/lib/checklists/mentions.ts
  - id: openwiki-source-1b05851699014a5c17a3466d
    resource: repo://src/lib/site/rich-title-links.ts
  - id: openwiki-source-0d7ee8b23c7e115457b05c3b
    resource: repo://src/lib/site/site-links.ts
  - id: openwiki-source-e8f899e04122bc971bcfbf9a
    resource: repo://src/lib/site/title-links.ts
  - id: openwiki-source-ce6e1de3d43d697256891714
    resource: repo://tests/unit/checklist-helpers.test.ts
  - id: openwiki-source-33601ec446dd211ab19be3a6
    resource: repo://tests/unit/links-audit.test.ts
  - id: openwiki-source-540e2e36b2ce880eb3ccb2db
    resource: repo://tests/unit/rich-title-links.test.ts
  - id: openwiki-source-1671321acf5a442819c95f78
    resource: repo://tests/unit/site-links.test.ts
  - id: openwiki-source-d06948302d69517a1c352582
    resource: repo://tests/unit/title-links.test.ts
generated: { by: "claude-code", at: "2026-12-23T11:00:26.233Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
---

# Published-title links and links audit

Torre writes the names of other pages in free text: a prerequisite row «La fatalidad», a Necesitarás note «Tener el Dofus Esmeralda», a paragraph that is just the title of a guide. DofusDB does not relate those names to anything, so before 2026-12-07 they rendered as plain text. Since then the public pages link every name that is exactly the title of a published page, and every link Torre wrote to his own site goes straight to the page that answers it. Both happen when a page renders, in pure code over data that may come from the cache, and never change what is stored.

## The title index

`titleLinks(index)` (`src/lib/site/title-links.ts`) builds the resolver from the search index (`cachedSearchIndex`, see [Site header, footer and search](site-shell-and-search.md)), so it sees exactly what an anonymous visitor can reach and shares the index's cache. `loadTitleLinks()` in `src/app/(frontend)/site-data.ts` returns it for a request.

- **Keys.** Titles are compared with `titleKey`: folded (no accents or case) and with everything that is not a letter or a digit turned into one space, so quotes and punctuation do not matter. `needKey` for Necesitarás notes folds the same way.
- **What counts.** Quest guides (`/<slug>`, kind `quest`), achievement pages (`achievement`) and the rest of the index's content, Dofus guides, checklists and standalone pages (`page`). Only links that stay on the site (starting with `/`) count, so a checklist in preparation whose card points at Squarespace is ignored, and metalogros are left out because they are anchors of `/metalogros` with zone names. When two pages share a title, the first added wins: the quest guide, then the achievement, then the rest.
- **`exact(text, { except })`**: the page whose title is the whole text.
- **`find(text, { except, singles })`**: every title that appears whole inside the text, without splitting words or overlapping. It tries runs of words from the longest (at most 14 words) down to two words, so the longest title wins, and returns them left to right with their positions in the original text. A one-word title is only matched with `singles`, and only when every other word around it is a framing word («logro», «misión», «en curso», «completar», «terminado», articles and «o», «y»), as in «Logro: Angorafobia»; elsewhere a single word would give false links.
- **`checklist(text)`**: the checklist whose name is the whole text, even when another page has the same title (the first on-site checklist row of the index with that key). Checklist mentions use it for a name the text introduces as a checklist.
- **`inline(text, options)`**: the text split into segments with an `href` on each title, or `undefined` when it names none.
- **`kindOf(href)`**: whether a link leads to a quest guide, an achievement or another page, so a prerequisite gets the quest icon only when it names a quest guide.
- **`except`**: the page being rendered. A page never links itself, but its own title still takes its words, so it is not matched as shorter titles either.

`prerequisiteLink(titles, text, options)` is the rule for a prerequisite row with no known prerequisite quest: the whole row as one link when it is a title, otherwise its segments, with `singles`.

## Rich text

`src/lib/site/rich-title-links.ts` applies the index to Lexical states:

- `withTitleLinks(value, titles, { except })` walks any data (a whole guide, achievement, checklist or Dofus guide) and turns a text node into a link when it is the only worded text among its siblings and its trimmed text is exactly a published title: a paragraph or list point that only says the title, perhaps followed by a loose sign such as a colon. The spaces stay outside the link. A title inside a sentence is not linked by this pass, even in bold, because Lexical splits a sentence into nodes by format. Existing links and autolinks keep their destination, and headings, code nodes and inline code are skipped.
- `withInlineTitleLinks(value, titles, options)` links titles inside a sentence: it reads the whole sentence under one parent (a line break or tab separates words) and splits a text node to link each title that falls entirely inside it, keeping the node's format. A title split across two nodes of different format is not linked. The Dofus guide sheet uses it for prerequisite sentences (with `singles`) and Necesitarás notes.

Both return the same object where nothing changes.

## Where pages use it

`SlugContent` (`src/app/(frontend)/[slug]/slug-page.tsx`) loads the titles once and passes each quest guide, achievement page, standalone page, checklist and Dofus guide through `withSiteLinks` and then `withTitleLinks`, with the page's own path as `except`; the views receive `titles` for their plain-text rows:

- **Quest guide header** (`questHeaderProps`): prerequisites through `prerequisiteLink` when DofusDB does not know the quest; a Necesitarás note that is a whole title links to it, and one without a quantity links the titles it names; reward items and reward notes named like a page link to it (see [Public quest guide page](guide-page.md)).
- **Achievement page**: quest cards Torre left unlinked take the quest guide with their title (`linkCardTitles`, only a quest guide, never an achievement or Dofus guide with the same name), «Necesitarás en total» notes and prerequisites follow the same rules (see [Achievement page](../achievements/achievement-page.md)).
- **Dofus guide**: quest rows, the sheet's prerequisites and notes, and reward items (see [Dofus guide page](../dofus-guides/dofus-guide-page.md)).
- **Checklists**: a mentioned name without its own link falls back to the published page with that title, or, when the text introduces it as a checklist (or it follows one in a list), to the checklist with that name through `checklist` (`src/lib/checklists/mentions.ts`, see [Checklist page](../checklists/checklist-page.md)).

## Links to Torre's own site

`src/lib/site/site-links.ts` decides where a link Torre wrote to `torrentearcano.com` (absolute, with or without `www`, or relative) goes:

- `ownSitePath(href)` returns the path of such a link, or `null` for another site, an anchor or something that is not an address.
- `resolveSiteLink(href, live, redirect?)` is what pages render. A link to another site is returned unchanged, and so are a subroute (`/s/guia.pdf`, `/api/…`) and a root file (`/algo.pdf`), which are not site pages. Otherwise it follows the chain: an old URL from the redirects table goes to its target (taking the target's anchor, or keeping the link's), a changed slug from the `redirects` collection goes to the new slug, and it stops at a path this site serves (a published page, the home page or an own route). A link with no redirect in between stays exactly as Torre wrote it, query included; one that went through redirects points at the final page. A path that answers 410, a 404, a chain that loops or one longer than 8 hops returns `null`: there is no link. Since the domain moved, Squarespace is this same site, so a link there would only reach a 404 here.
- `withSiteLinks(value, live, redirect?)` rewrites every Lexical `link` and `autolink` with a written URL (not an internal document link) through `resolveSiteLink`, and replaces a link that leads nowhere with its children, so its text and formatting remain.
- `siteLinkHref` keeps the old behaviour for the importer and the `pnpm links:legacy` report: what leads nowhere keeps its address on the old site, absolute, so the report can count it as unresolved.
- `isPlaceholderHref` spots the coordinates Squarespace linked to an empty `#` on the guide itself.

`loadLiveSlug()` gives the pages a `LiveSlug` (whether `/<slug>` is something the site shows) that also carries the changed-slug resolver (`withRedirects`), read from the same cache the proxy uses, so following redirects costs no extra query. The proxy itself answers a changed slug with one 308 and a single `Location` header, instead of letting the ISR page send it twice on its first render (see [Redirects and SEO](../operations/redirects-and-seo.md)).

## Links audit

`pnpm links:audit` (`scripts/links-audit.ts`) repeats the production link inventory after each fix. It only sends GET requests with the user agent `ta-link-audit`, always exits 0 (it is a report, not a gate) and writes `enlaces.csv` with a summary by category.

- **Options.** `--base <url>` (default `https://www.torrentearcano.com`), `--limit <n>` pages, `--out <dir>` (default `tmp/links-audit`, outside git) and `--cache` to reuse the HTML already downloaded in `<out>/html`.
- **Crawl** (`scripts/links-audit/crawl.ts`): reads `/sitemap.xml` (without it, it says so and exits), downloads the pages six at a time and keeps only the extracted facts, not the HTML. It resolves link targets without following redirects automatically, following the chain by hand up to five hops and recording each `Location` header separately.
- **Analysis** (`scripts/links-audit/analyze.ts`, pure, parsed with happy-dom in batches of 100 pages to stay within memory): for each page it extracts the `h1`, the prerequisite rows, links, short leaf texts and names between «…». `findUnlinked` reports `prerrequisito` (a row without a link that is or contains another page's title), `mencion` (an element whose whole text is another page's title) and `cita` (a quoted name not linked on the page); a page never mentions itself. `findOffsiteLinks` takes the site's own links whose path is not in the sitemap (`/x` and `/x/` are the same, `/_next`, `/api` and `/admin` are skipped), and `classifyTarget` sorts them into `enlace-roto` (404, 410, or a redirect ending in one), `enlace-redireccion` (a redirect to a live page) and `enlace-location-doble` (more than one `Location`). A target that did not answer is `sin-comprobar`, so it shows in the CSV and the summary instead of disappearing.

## Tests

- `tests/unit/title-links.test.ts`: `titleKey`, exact titles of a guide, an achievement or a page, no metalogros or off-site pages, the quest guide winning a shared title, no self links, `kindOf`; `find` with positions in the original text, one-word titles only with `singles` and framing words, several titles left to right, the longest title winning without splitting words, and `inline`.
- `tests/unit/rich-title-links.test.ts`: `withTitleLinks` (a whole text node becomes a link, a title inside a sentence or in a formatted fragment does not, existing links keep their target, no self link, spaces outside the link, a trailing loose sign, no headings or code) and `withInlineTitleLinks` (only the title linked with its format, line breaks separating words, no links in links, code, headings or the page itself, one-word titles with `singles`, titles split across nodes left alone).
- `tests/unit/site-links.test.ts`: own-site detection, served paths, relative links for served pages, no link for what the site does not serve, subroutes and root files left as written, 410s, `siteLinkHref` keeping the old address, placeholder `#` links, `withSiteLinks` over rich text, and following changed slugs and the redirects table to the final page with its anchor, stopping on loops.
- `tests/unit/links-audit.test.ts`: `findUnlinked`, `findOffsiteLinks` and `classifyTarget`, and the CSV and summary.
