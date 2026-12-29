// La parte sin git ni gh de `pnpm changelog` (scripts/changelog.ts): qué PR faltan en
// CHANGELOG.md, en qué grupo entran, cómo «Sin publicar» pasa a ser una versión y qué avisa
// `pnpm review:release`. Lo escrito a mano nunca se reescribe: solo se añaden líneas.

export type PullRequest = { number: number; title: string; url: string }

export const UNRELEASED = 'Sin publicar'

// El orden en que salen en cada versión.
const GROUPS = ['Nuevo', 'Mejoras', 'Arreglos', 'Interno'] as const
type Group = (typeof GROUPS)[number]

const GROUP_BY_TYPE: Record<string, Group> = { feat: 'Nuevo', perf: 'Mejoras', fix: 'Arreglos' }

// La expresión de semver.org, la misma que comprueba release.yml.
const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-((0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(\.(0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(\+([0-9a-zA-Z-]+(\.[0-9a-zA-Z-]+)*))?$/

/** Los PR que un texto enlaza como `[#123](…)`. Un «#215» suelto es otra cosa (una misión). */
export function mentionedPullRequests(text: string): Set<number> {
  return new Set([...text.matchAll(/\[#(\d+)\]\(/g)].map((match) => Number(match[1])))
}

/** El refresco diario de la wiki y el PR que solo pone al día el changelog no se cuentan. */
export function skipsChangelog(title: string): boolean {
  return /^docs\((openwiki|changelog)\)!?:/.test(title)
}

type Section = { heading: string; name: string; body: string }

/** El archivo en la presentación y sus secciones `## …`. Juntarlas da el mismo texto. */
function parse(changelog: string): { intro: string; sections: Section[] } {
  const [intro, ...chunks] = changelog.split(/^(?=## )/m)
  const sections = chunks.map((chunk) => {
    const end = chunk.indexOf('\n')
    const heading = end < 0 ? chunk : chunk.slice(0, end)
    return {
      heading,
      // «## v1.2.0 (2026-12-24)» se llama v1.2.0.
      name: heading.replace(/^## /, '').replace(/ \(\d{4}-\d{2}-\d{2}\)\s*$/, ''),
      body: end < 0 ? '' : chunk.slice(end + 1),
    }
  })
  return { intro, sections }
}

function render(intro: string, sections: readonly Section[]): string {
  const blocks = sections.map(({ heading, body }) =>
    body.trim() ? `${heading}\n\n${body.trim()}\n` : `${heading}\n`,
  )
  return `${intro.trim()}\n\n${blocks.join('\n')}`
}

/** El texto de una sección, sin su título; undefined si no existe. */
export function sectionBody(changelog: string, name: string): string | undefined {
  return parse(changelog)
    .sections.find((section) => section.name === name)
    ?.body.trim()
}

/** Añade líneas al final de su grupo, o crea el grupo en su sitio. */
function addToGroup(body: string, group: Group, lines: string): string {
  const blocks = body.trim() ? body.trim().split(/^(?=### )/m) : []
  const nameOf = (block: string) => /^### (.+)/.exec(block)?.[1].trim()
  const index = blocks.findIndex((block) => nameOf(block) === group)
  if (index >= 0) {
    blocks[index] = `${blocks[index].trim()}\n${lines}`
  } else {
    const later: readonly string[] = GROUPS.slice(GROUPS.indexOf(group) + 1)
    const before = blocks.findIndex((block) => later.includes(nameOf(block) ?? ''))
    blocks.splice(before < 0 ? blocks.length : before, 0, `### ${group}\n\n${lines}`)
  }
  return blocks.map((block) => block.trim()).join('\n\n')
}

/** La línea de un PR a partir de su título: un borrador para quien prepara el release. */
function entry({ number, title, url }: PullRequest): { group: Group; line: string } {
  const [, type = '', scope = '', subject = title] =
    /^([a-z]+)(?:\(([^)]*)\))?!?:\s*(.+)$/.exec(title) ?? []
  const text = subject.trim().replace(/[\\`*_[\]<]/g, '\\$&')
  const line = scope
    ? `- **${scope}:** ${text} ([#${number}](${url})).`
    : `- ${text.charAt(0).toUpperCase()}${text.slice(1)} ([#${number}](${url})).`
  return { group: GROUP_BY_TYPE[type] ?? 'Interno', line }
}

const missing = (changelog: string, pullRequests: readonly PullRequest[]) => {
  const mentioned = mentionedPullRequests(changelog)
  return pullRequests.filter(
    ({ number, title }) => !mentioned.has(number) && !skipsChangelog(title),
  )
}

/** Suma a una sección los PR que ninguna sección nombra todavía. */
export function addPullRequests(
  changelog: string,
  name: string,
  pullRequests: readonly PullRequest[],
): string {
  const added = missing(changelog, pullRequests)
  if (added.length === 0) return changelog
  const { intro, sections } = parse(changelog)
  const section = sections.find((candidate) => candidate.name === name)
  if (!section) throw new Error(`CHANGELOG.md no tiene la sección «${name}».`)
  for (const { group, line } of added.map(entry)) {
    section.body = addToGroup(section.body, group, line)
  }
  return render(intro, sections)
}

/**
 * «Sin publicar» pasa a ser la versión y queda vacía. Si la versión ya tiene sección (se
 * preparó antes y después entró otro PR), se le suma lo nuevo.
 */
export function cutVersion(changelog: string, version: string, date: string): string {
  const { intro, sections } = parse(changelog)
  const unreleased = sections.find((section) => section.name === UNRELEASED)
  if (!unreleased) throw new Error(`CHANGELOG.md no tiene la sección «${UNRELEASED}».`)
  const heading = `## v${version} (${date})`
  const existing = sections.find((section) => section.name === `v${version}`)
  if (existing) {
    existing.heading = heading
    for (const block of unreleased.body.trim().split(/^(?=### )/m)) {
      const group = GROUPS.find((name) => block.startsWith(`### ${name}\n`))
      if (group) {
        existing.body = addToGroup(existing.body, group, block.slice(block.indexOf('\n')).trim())
      } else if (block.trim()) {
        throw new Error(`«${UNRELEASED}» tiene texto fuera de sus grupos: ${GROUPS.join(', ')}.`)
      }
    }
  } else {
    sections.splice(sections.indexOf(unreleased) + 1, 0, {
      heading,
      name: `v${version}`,
      body: unreleased.body,
    })
  }
  unreleased.body = ''
  return render(intro, sections)
}

/** Las versiones del archivo que aún no se publicaron, de la más nueva a la más vieja. */
function pendingSections(changelog: string, lastTag: string): Section[] {
  const versions = parse(changelog).sections.filter((section) => section.name !== UNRELEASED)
  const published = versions.findIndex((section) => section.name === lastTag)
  return published < 0 ? versions : versions.slice(0, published)
}

/** La versión preparada para salir (v1.27.0), si ya tiene sección. */
export const pendingVersion = (changelog: string, lastTag: string): string | undefined =>
  pendingSections(changelog, lastTag)[0]?.name

/**
 * Lo que le falta al changelog antes de lanzar lo que hay desde `lastTag`. Sin la lista de PR
 * (gh no respondió) mira solo lo que dice el archivo.
 */
export function releaseWarnings(
  changelog: string,
  lastTag: string,
  pullRequests: readonly PullRequest[] = [],
): string[] {
  if (sectionBody(changelog, lastTag) === undefined) {
    return [
      `CHANGELOG.md no tiene la sección de ${lastTag}, la última publicada: trae a main el commit docs(changelog) de su rama.`,
    ]
  }
  const pending = pendingSections(changelog, lastTag)
  const [next] = pending
  if (!next) {
    return [
      `CHANGELOG.md no tiene la sección de la próxima versión (la última es ${lastTag}): pnpm changelog <versión>.`,
    ]
  }
  const version = next.name.slice(1)
  const warnings: string[] = []
  if (pending.length > 1) {
    const names = pending.map((section) => section.name).join(', ')
    warnings.push(
      `CHANGELOG.md tiene más de una versión sin publicar (${names}): junta sus cambios.`,
    )
  }
  if (!next.body.trim()) warnings.push(`La sección ${next.name} está vacía en CHANGELOG.md.`)
  if (sectionBody(changelog, UNRELEASED)) {
    warnings.push(
      `CHANGELOG.md tiene cambios en «${UNRELEASED}» que no saldrían en ${next.name}: pnpm changelog ${version}.`,
    )
  }
  const unlisted = missing(changelog, pullRequests)
  if (unlisted.length > 0) {
    const numbers = unlisted.map(({ number }) => `#${number}`).join(', ')
    warnings.push(`CHANGELOG.md no nombra ${numbers}: pnpm changelog ${version}.`)
  }
  return warnings
}

/** La última versión publicada, sin contar las de prueba (-rc.1). */
export function lastRelease(tags: readonly string[]): string | undefined {
  const parts = (tag: string) => tag.slice(1).split('.').map(Number) as [number, number, number]
  return tags
    .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag))
    .sort((a, b) => {
      const [x, y] = [parts(a), parts(b)]
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]
    })[0]
}

/**
 * Los commits de `git log --format=%H%n%b%x00`, y los que nombra cada uno: el que llegó con
 * `git cherry-pick -x` a la rama del release cuenta también como el suyo de main.
 */
export function mainCommits(log: string): string[] {
  return log
    .split('\0')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => [
      entry.split('\n', 1)[0]!,
      ...[...entry.matchAll(/^\(cherry picked from commit ([0-9a-f]{40})\)$/gm)].map(
        ([, original]) => original!,
      ),
    ])
}

export type MergedPullRequest = PullRequest & { mergeCommit: { oid: string } | null }

/** Los PR cuyo último commit está en el rango, en el orden en que entraron en main. */
export function pullRequestsInRange(
  commits: readonly string[],
  merged: readonly MergedPullRequest[],
): PullRequest[] {
  const byCommit = new Map(merged.map((pr) => [pr.mergeCommit?.oid, pr]))
  const found = new Set(commits.flatMap((commit) => byCommit.get(commit) ?? []))
  return [...found].map(({ number, title, url }) => ({ number, title, url }))
}

export type ChangelogArgs = { mode: 'pending' } | { mode: 'cut' | 'notes'; version: string }

export function parseChangelogArgs(argv: readonly string[]): ChangelogArgs {
  const args = argv.filter((arg) => arg !== '--')
  if (args.length === 0) return { mode: 'pending' }
  const mode = args[0] === '--notes' ? 'notes' : 'cut'
  const [version = '', ...rest] = (mode === 'notes' ? args.slice(1) : args).map((arg) =>
    arg.replace(/^v(?=\d)/, ''),
  )
  if (!SEMVER.test(version) || rest.length > 0) {
    throw new Error('Uso: pnpm changelog [<versión>] | --notes <versión> (versión semver: 1.2.3)')
  }
  return { mode, version }
}
