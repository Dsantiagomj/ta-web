---
type: workflow
title: CI and quality gates
description: The checks every change passes, from local git hooks (format, lint, AI review, conventional commits) to the CI jobs, the Pruebas aggregator required on main, the dependency audit rule and the advisory GGA review.
tags: [ci, github-actions, git-hooks, lefthook, security, code-review]
sources:
  - id: openwiki-source-1364a33be7315005959b4797
    resource: repo://.gga
  - id: openwiki-source-5d858e7b4235d902adedd6f3
    resource: repo://.github/actions/chromium/action.yml
  - id: openwiki-source-1f1c0a11ec18da8a9442b5d2
    resource: repo://.github/actions/next-build/action.yml
  - id: openwiki-source-a498d12b0fe420504dc2f1dd
    resource: repo://.github/actions/setup/action.yml
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-f235d856bed1fd44853c5195
    resource: repo://.prettierignore
  - id: openwiki-source-2615540ec7553288b52f775d
    resource: repo://docs/legacy/infra.md
  - id: openwiki-source-c8e16e16c743abca9f070b43
    resource: repo://docs/legacy/security.md
  - id: openwiki-source-72b816a72bb5f72d95b334ea
    resource: repo://lefthook.yml
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-40275cb92c3610938f16ade3
    resource: repo://pnpm-workspace.yaml
  - id: openwiki-source-cc2828785988d51226a4241e
    resource: repo://renovate.json
  - id: openwiki-source-cd9d1e763d523a959544b0da
    resource: repo://scripts/ci/ci-scope.ts
  - id: openwiki-source-8a351af10d89cd949447bf39
    resource: repo://scripts/ci/playwright-chromium.sh
  - id: openwiki-source-07c2e95fae4957fea0a4f592
    resource: repo://scripts/hooks/commit-msg.sh
  - id: openwiki-source-de5a7370ff2798c2513d3fab
    resource: repo://scripts/hooks/gga-review.sh
  - id: openwiki-source-9c14f95dbdd9ad40456ae276
    resource: repo://tests/unit/actions-pinned.test.ts
  - id: openwiki-source-df675f234c6de2c1dfaaa1b1
    resource: repo://tests/unit/ci-scope.test.ts
  - id: openwiki-source-d3495e3108db609ea7dcace0
    resource: repo://tests/unit/commit-msg.test.ts
  - id: openwiki-source-ced3a64571b8d5ee005bfe33
    resource: repo://tests/unit/gga-review-hook.test.ts
generated: { by: "claude-code", at: "2026-12-25T09:00:32.948Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-25T09:00:32.948Z
---

# CI and quality gates

Checks run in two places: git hooks on the developer's machine, and the `CI` workflow on GitHub. Branch protection on `main` requires one aggregated check, `Pruebas`.

## Local git hooks

`lefthook.yml` defines the hooks. `pnpm install` installs them, since `lefthook` is allowed to run its install script in `pnpm-workspace.yaml`. Lefthook is a Go binary, so the hooks do not depend on a separate npm runtime.

### pre-commit

Runs in order (`piped: true`) and stops at the first failure:

1. **formato**: `prettier --write --ignore-unknown` on staged `ts, tsx, js, mjs, cjs, json, css, yml, yaml` files; fixes are re-staged. Markdown is not in the list, so doc tables keep their hand alignment. `.prettierignore` also skips every `*.md` file, the whole `openwiki/` directory, which OpenWiki generates, the saved Squarespace pages the import parsers read as they are (`tests/fixtures/squarespace/`, `tests/fixtures/dofus-guides/`, `tests/fixtures/pages/`, `tests/fixtures/section-pages/` and `tests/fixtures/import-golden/pages/`), the saved legal pages in `tests/integration/fixtures/legal-texts/` and the golden outputs in `tests/fixtures/import-golden/expected/`, which `pnpm test:import -u` writes and the test compares byte for byte.
2. **lint**: `eslint --fix` on staged JS/TS files; fixes are re-staged.
3. **gga**: `scripts/hooks/gga-review.sh` runs `gga run`, an AI review of the staged files against `AGENTS.md` and every area file in `docs/agents/`: gga reads one rules file, so the hook concatenates them into `gga-rules.md` inside the git directory (never committed) and passes its path as `GGA_RULES`, which `.gga` reads as `RULES_FILE` (a bare `gga run` falls back to `AGENTS.md` alone). If `gga` is not installed it prints a warning and lets the commit through. gga calls `claude --print` without a model, which would use Claude Code's default model, possibly an expensive one, so the hook exports `ANTHROPIC_MODEL` as `GGA_CLAUDE_MODEL` or `claude-sonnet-5-5`; an `ANTHROPIC_MODEL` already in the shell does not change it (`tests/unit/gga-review-hook.test.ts`).

This hook is the only AI review: CI ran a second copy until 2026-11-13, which failed on Codex usage limits, so the review now happens once, before the commit. `.gga` configures it: provider `claude` (the Claude Code CLI), overridable per run with `GGA_PROVIDER` (`GGA_PROVIDER=codex git commit …`); it reviews `ts, tsx, js, mjs, css, md`; it excludes generated files (lockfile, Payload types and import map, migrations, `.d.ts`, minified files, `.next`) the third-party agent skills in `.claude/skills/`, which `skills-lock.json` pins by hash, and `docs/research/url-map.md`, which `pnpm urls:map` writes; `RULES_FILE` is `GGA_RULES` or else `AGENTS.md`; `STRICT_MODE` treats an ambiguous verdict as a failure; timeout 300 s; PR base branch `main`.

`LEFTHOOK_EXCLUDE=gga git commit …` skips the review once. AGENTS.md forbids skipping hooks (`--no-verify`, `LEFTHOOK=0`, `LEFTHOOK_EXCLUDE`) unless the user asks.

### commit-msg

`scripts/hooks/commit-msg.sh`:

- Rejects any non-comment line starting with `Co-Authored-By:` (case-insensitive), checked first so even git-generated messages cannot carry it.
- Passes `Merge …`, `Revert "…`, `fixup!`, `squash!` and `amend!` subjects.
- Otherwise requires a conventional commit subject: `type(scope)!: description` with type in `feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert`, an optional scope without spaces or parentheses, an optional `!`, and a non-space character after `: `.

`tests/unit/commit-msg.test.ts` runs the script against sample messages.

## The CI workflow

`.github/workflows/ci.yml` runs on every pull request and every push to `main`. A new push to a PR cancels the previous run; runs on `main` are never cancelled. Workflow-level permissions are `contents: read`, and `PAYLOAD_SECRET` is a fixed dummy value.

Each job uses the composite action `.github/actions/setup`: pnpm, Node from `.nvmrc` with `check-latest: true` (the runner image's Node 24 may predate the `engines` floor of 24.22.3, Payload's minimum) and the pnpm store cache, then `pnpm install --frozen-lockfile`.

Every third-party action in the workflows and composite actions is pinned to a full commit SHA with its version in a comment (`uses: actions/checkout@<sha> # v7.0.1`), because a tag can be moved to other code and `release.yml` holds `RAILWAY_TOKEN`. `tests/unit/actions-pinned.test.ts` fails on any tag or branch reference; `docs/legacy/security.md` (GitHub Actions) describes how to resolve a new tag to its commit when updating an action by hand.

`renovate.json` configures Renovate, which does nothing until the owner installs the Renovate GitHub App on the repo (`npx renovate-config-validator --strict renovate.json` checks a change). Once installed it groups minor and patch updates into one PR for `dependencies` and one for `devDependencies` and `packageManager`, groups GitHub Actions while keeping the full SHA and its version comment, opens no PR for major versions or for Next, Payload, Better Auth and Postgres until someone ticks them in the dependency dashboard (Payload carries the repo's patches), and leaves the `overrides`, `happy-dom`, Node and `engines` alone. It runs on Monday mornings, opens at most two PRs, waits until a version is 14 days old and never merges; security alerts stay with Dependabot. `renovate.json` counts as `offline` for the change scope.

| Job | Name | What it runs |
|---|---|---|
| `changes` | Cambios | Decides which jobs this change needs (`scripts/ci/ci-scope.ts`), see below |
| `install` | Instalación | The setup action, to check that `pnpm install --frozen-lockfile` passes; no job waits for it |
| `lint` | Lint y formato | `pnpm lint`, `pnpm format:check` |
| `typecheck` | Tipos | `pnpm typecheck`, then `pnpm generate:types` and `git diff --exit-code -- src/payload-types.ts` |
| `unit` | Unitarias | `pnpm test` with `COVERAGE=unit`, then uploads its coverage report as `coverage-unit` (1 day) |
| `import` | Importación | `pnpm test:import`, the thirty golden pages of the Squarespace import, without a database or the network (see [Import golden tests](../testing/import-golden.md)) |
| `build` | Build | The run's only `pnpm build`, with `.next/cache` cached by lockfile and `src/**` hashes; it packs `.next` without its cache into a zstd tarball (upload-artifact drops the symlinks into `node_modules`) and uploads it as the `next-build` artifact, overwritten on a re-run and kept 30 days so failed jobs can be re-run |
| `integration` | Integración 1/3 to 3/3 | `pnpm test:integration --shard=<part>/3`, each part against its own empty `postgres:17.11` service and with `COVERAGE=integration-<part>`; inside a part the files still run one at a time because they share the database; each part uploads its coverage report (1 day) |
| `coverage` | Cobertura (informativa) | After `unit` and `integration`, downloads every `coverage-*` artifact and runs `pnpm coverage:report`, which merges them into a per-folder summary on the run page; it continues on error and `Pruebas` does not wait for it (see [Test suites](../testing/test-suites.md)) |
| `e2e` | E2E 1/4 to 4/4 | `pnpm test:e2e --shard=<part>/4`, each part with its own empty `postgres:17.11` service and one worker, on the Build job's build, which the composite action `.github/actions/next-build` unpacks into `.next` (`E2E_SKIP_BUILD=1`). Playwright shards by test count and the account specs, which come last, take about four times longer, so `PWTEST_SHARD_WEIGHTS=41:33:16:10` sets each part's share of the tests; part 1 then runs `pnpm test:e2e:dev-gate` (the app in dev mode: public, with `noindex`) on the same build; on failure each part uploads its Playwright report as `playwright-report-<part>` (7 days) |
| `lighthouse` | Presupuestos (Lighthouse CI) 1/4 to 4/4 | `pnpm test:lhci` on a quarter of the pages each (`LHCI_SHARD`), against its own empty Postgres and on the Build job's build (`next-build`, `E2E_SKIP_BUILD=1`); the reports are uploaded as `lighthouse-<part>` (7 days) unless the run was cancelled |
| `audit` | Auditoría | Dependency audit, see below |
| `pruebas` | Pruebas | Aggregator |

The `e2e` and `lighthouse` jobs install Playwright's Chromium through the composite action `.github/actions/chromium`, with a 20-minute limit on that step: it caches `~/.cache/ms-playwright` by Playwright version and runs `scripts/ci/playwright-chromium.sh` to install the browser, or only its system dependencies (`--cached`) on a cache hit. The runner image already has Google Chrome and almost all of its libraries, so the script first checks whether Chromium launches and calls apt only if it does not; each download or apt attempt has a 5-minute limit and is retried after 15 s and 30 s. This came after the Ubuntu mirrors' DNS failed for hours on 2026-11-11 and apt hung. The smoke workflow uses the same script.

Every job except `install`, `audit`, `coverage`, `e2e` and `lighthouse` depends only on `changes`, and they run in parallel; `e2e` and `lighthouse` also wait for `build`. Nothing waits for `install`: with the store cache each job installs in about 20 s, and waiting for it delayed every job's start by 30 s; when `pnpm-lock.yaml` changes, the jobs download the dependencies at the same time. The integration, E2E and Lighthouse jobs apply the committed migrations to an empty database; nothing uses schema push. The budgets run in parallel with the E2E job rather than after it, and neither compiles: Next is built once per run and every E2E and Lighthouse part downloads that build. See [Performance budgets](../testing/performance-budgets.md).

### Change scope

The `changes` job decides which jobs a change needs. On a pull request it lists the files of the PR (`git diff --name-only --no-renames HEAD^1 HEAD` on the merge commit, so a moved file shows both its old and new path) and pipes them to `scripts/ci/ci-scope.ts`, which writes `scope` and `jobs` (JSON) to `GITHUB_OUTPUT`. Each job runs only when its name is in `jobs`. The highest scope among the files wins:

| Scope | Files | Jobs |
|---|---|---|
| `docs` | `docs/`, `openwiki/`, and Markdown anywhere except `src/` and `public/` | `install`, `lint`, `audit` |
| `offline` | What never enters the build or the E2E and Lighthouse servers: the import, redirect, legacy-link and links-audit scripts (`scripts/links-audit.ts` and everything under `scripts/links-audit/`), hooks and a few other scripts (the release review, `changelog` with its plan and PR helpers, `news-plan`, `stale-pages-notice`, `backfill-guides`, `backfill-summary-text`, `links-legacy`, `url-map`, the guide reward and shown-items scripts (`backfill-guide-rewards`, `prefer-dofusdb-rewards`, `fix-reward-typos`, `backfill-shown-items`), `seed-site-copy`, `refresh-game-data`, `dungeon-notes`, `payload-script`, `media-sizes`, `zone-backgrounds`, `create-migration`, `migration-snapshots`, `fix-lost-letter-slugs` and everything under `scripts/slugs/`, `fix-alignment-numbers` and everything under `scripts/alignment/`, and the `build-*` image scripts), `tests/unit`, `tests/integration`, `tests/import`, fixtures except the zone backgrounds in `tests/fixtures/zones/` (the E2E and Lighthouse seeds use them, so they run the build, the E2E and the budgets), the Vitest configs (including `vitest.import.config.mts` and `vitest.coverage.mts`), ESLint, lefthook, gga and Prettier configs, `.mcp.json`, `skills-lock.json`, `renovate.json`, `.env.example`, `.claude/`, `.railway/` | adds `typecheck`, `unit`, `integration`, `import` |
| `full` | Everything else, including anything unrecognized | adds `build`, `e2e`, `lighthouse` |

A push to `main`, an empty file list or a diff that cannot be computed runs everything (`CI_SCOPE_FULL=1`). The audit runs in every scope, so a new critical advisory blocks every PR. A new script under `scripts/` counts as `full` until it is added to the offline list. If the script writes no `jobs`, the job fails. `tests/unit/ci-scope.test.ts` covers the rules.

### Pruebas

`Pruebas` runs with `if: always()` and needs every job except the informative `coverage`. It fails when `changes` did not succeed, when any job failed or was cancelled, or when a job that `changes` listed in `jobs` did not succeed; a skipped job passes only when `changes` did not ask for it. It prints the scope and each job's result. Branch protection requires it, and the release workflow checks that it passed on the commit being released. See [Deployment and releases](../operations/deployment.md).

### Dependency audit

The `audit` job reads `pnpm-lock.yaml` only; it does not install anything.

- `pnpm audit --prod --audit-level critical` fails the job. A new critical advisory in a production dependency blocks every PR until it is fixed or explicitly accepted, on purpose: it means production has a known critical hole.
- `pnpm audit --prod --audit-level high` only adds a warning annotation, so a fresh high advisory does not freeze the repo while it is assessed.
- Dev-only advisories do not count; they never reach the server.

Transitive security fixes are applied as `overrides` in `pnpm-workspace.yaml` (pnpm 11 ignores the `pnpm` field of `package.json`). Current overrides: `dompurify` (via the admin's Monaco editor), `happy-dom` (via `@lexical/headless`; it is also a direct dev dependency at the same version, because the [Squarespace import](../data/squarespace-import.md) parses untrusted HTML with it), `esbuild` scoped to `@esbuild-kit/core-utils`, `minimatch@10` scoped to the 10.x line, because ESLint plugins still call minimatch 3 as a function and 11.x no longer allows that, and `vite` 8.3.8 (via `@sentry/nextjs` and `vitest`), added on 2026-12-17 for a critical advisory about Vite's network-exposed dev server, which the site never runs, so the audit job stays green. `docs/legacy/security.md` records the accepted dependency risks and, since 2026-12-07 also holds the member accounts threat model (what is protected, trust boundaries, the rule and task for each threat, where Premium is checked and a review checklist) ahead of its dependency section; since the accounts landed each threat row names the code and the test that cover it, and it adds rows for the unfinished feature's public exposure, a spoofed client IP, the E2E mail outbox and extra accounts and quota burn (the daily, per-IP and per-network sign-up caps, the per-browser limit and account blocks; see [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md)). Its session theft row now also names the device limit on free accounts, and its progress API row the read-only characters without Premium (see [Premium entitlements and billing](../members/premium-and-billing.md)). Its accepted list has been empty since 2026-12-23, when `pnpm audit` reported nothing: the Dependabot alerts closed on 2026-12-22 raised `@sentry/nextjs` to 11.11.0 (the first release whose build plugins take `glob` 14) and `@lhci/cli` to 0.16.1 (`basic-ftp` 6), with `semver` fixed in the lockfile alone, and the last two accepted entries left because GitHub withdrew the `deepmerge` advisory and narrowed the `minimatch` one to versions 7 to 11, which leaves the ESLint plugins' `minimatch` 3 outside it. A new accepted risk needs the advisory, its severity, where the package comes from, why it is accepted and what lets it be dropped. `patchedDependencies` in `pnpm-workspace.yaml` holds the repo's own patches to `payload` and `@payloadcms/ui` 3.97.0; pnpm fails the install when a new version no longer takes a patch.


## Related pages

- [Test suites](../testing/test-suites.md)
- [Deployment and releases](../operations/deployment.md)
- [Local development](local-development.md)
- [Performance budgets](../testing/performance-budgets.md)
- [Release review](release-review.md): `pnpm review:release`, the AI review of everything entering a release, run by hand before `release.yml`
