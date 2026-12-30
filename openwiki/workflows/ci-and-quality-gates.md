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
  - id: openwiki-source-a25d543fb072b0ddad24458f
    resource: repo://scripts/ci/release-gate.ts
  - id: openwiki-source-07c2e95fae4957fea0a4f592
    resource: repo://scripts/hooks/commit-msg.sh
  - id: openwiki-source-de5a7370ff2798c2513d3fab
    resource: repo://scripts/hooks/gga-review.sh
  - id: openwiki-source-9c14f95dbdd9ad40456ae276
    resource: repo://tests/unit/actions-pinned.test.ts
  - id: openwiki-source-df675f234c6de2c1dfaaa1b1
    resource: repo://tests/unit/ci-scope.test.ts
  - id: openwiki-source-c2ec8f72197d65837cb0d064
    resource: repo://tests/unit/ci-timeouts.test.ts
  - id: openwiki-source-6d6f143e311d323c60e6ebb7
    resource: repo://tests/unit/ci-workflow.test.ts
  - id: openwiki-source-d3495e3108db609ea7dcace0
    resource: repo://tests/unit/commit-msg.test.ts
  - id: openwiki-source-ced3a64571b8d5ee005bfe33
    resource: repo://tests/unit/gga-review-hook.test.ts
  - id: openwiki-source-eb9776f15f7d8341ad94eb30
    resource: repo://tests/unit/release-gate.test.ts
generated: { by: "claude-code", at: "2026-12-30T09:00:23.929Z" }
verified:
  - by: openwiki/0.4.3
    at: 2026-12-30T09:00:23.929Z
---

# CI and quality gates

Checks run in two places: git hooks on the developer's machine, and the `CI` workflow on GitHub. Branch protection on `main` requires one aggregated check, `Pruebas`.

## Local git hooks

`lefthook.yml` defines the hooks. `pnpm install` installs them, since `lefthook` is allowed to run its install script in `pnpm-workspace.yaml`. Lefthook is a Go binary, so the hooks do not depend on a separate npm runtime.

### pre-commit

Runs in order (`piped: true`) and stops at the first failure:

1. **formato**: `prettier --write --ignore-unknown` on staged `ts, tsx, js, mjs, cjs, json, css, yml, yaml` files; fixes are re-staged. Markdown is not in the list, so doc tables keep their hand alignment. `.prettierignore` also skips every `*.md` file, the whole `openwiki/` directory, which OpenWiki generates, the saved legal pages in `tests/integration/fixtures/legal-texts/`, which the parser reads as they are, the Nebuloso data copied from silvestre-checklist in `tests/fixtures/silvestre-checklist/` and the third-party skills in `.claude/skills/`. The saved Squarespace pages and the golden import outputs it used to skip left with the importer on 2026-12-25.
2. **lint**: `eslint --fix` on staged JS/TS files; fixes are re-staged.
3. **gga**: `scripts/hooks/gga-review.sh` runs `gga run`, an AI review of the staged files against `AGENTS.md` and every area file in `docs/agents/`: gga reads one rules file, so the hook concatenates them into `gga-rules.md` inside the git directory (never committed) and passes its path as `GGA_RULES`, which `.gga` reads as `RULES_FILE` (a bare `gga run` falls back to `AGENTS.md` alone). If `gga` is not installed it prints a warning and lets the commit through. gga calls `claude --print` without a model, which would use Claude Code's default model, possibly an expensive one, so the hook exports `ANTHROPIC_MODEL` as `GGA_CLAUDE_MODEL` or `claude-sonnet-5-5`; an `ANTHROPIC_MODEL` already in the shell does not change it (`tests/unit/gga-review-hook.test.ts`).

This hook is the only AI review: CI ran a second copy until 2026-11-13, which failed on Codex usage limits, so the review now happens once, before the commit. `.gga` configures it: provider `claude` (the Claude Code CLI), overridable per run with `GGA_PROVIDER` (`GGA_PROVIDER=codex git commit …`); it reviews `ts, tsx, js, mjs, css, pcss, md`; it excludes generated files (lockfile, Payload types and import map, migrations, `.d.ts`, minified files, `.next`) the third-party agent skills in `.claude/skills/`, which `skills-lock.json` pins by hash, the tesseract.js reader copied into `public/lector/`, which a test compares with its package, and `docs/research/url-map.md`, which `pnpm urls:map` writes; `RULES_FILE` is `GGA_RULES` or else `AGENTS.md`; `STRICT_MODE` treats an ambiguous verdict as a failure; timeout 300 s; PR base branch `main`.

`LEFTHOOK_EXCLUDE=gga git commit …` skips the review once. AGENTS.md forbids skipping hooks (`--no-verify`, `LEFTHOOK=0`, `LEFTHOOK_EXCLUDE`) unless the user asks.

### commit-msg

`scripts/hooks/commit-msg.sh`:

- Rejects any non-comment line starting with `Co-Authored-By:` (case-insensitive), checked first so even git-generated messages cannot carry it.
- Passes `Merge …`, `Revert "…`, `fixup!`, `squash!` and `amend!` subjects.
- Otherwise requires a conventional commit subject: `type(scope)!: description` with type in `feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert`, an optional scope without spaces or parentheses, an optional `!`, and a non-space character after `: `.

`tests/unit/commit-msg.test.ts` runs the script against sample messages.

## The CI workflow

`.github/workflows/ci.yml` runs on every pull request and every push to `main` or to a `release/v*` branch, the branch each release is cut from. Every job has its own `timeout-minutes`, about three times what it usually takes, so a hung job no longer holds its runner for GitHub's six-hour default; `tests/unit/ci-timeouts.test.ts` fails when a job has no limit or one above 40 minutes. A new push to a PR cancels the previous run; runs on `main` are never cancelled, and each commit on `main` has its own concurrency group (the commit SHA instead of the branch), so a release commit's run no longer waits for the previous commit's run to finish. Workflow-level permissions are `contents: read`, and `PAYLOAD_SECRET` is a fixed dummy value.

Each job uses the composite action `.github/actions/setup`: pnpm, Node from `.nvmrc` with `check-latest: true` (the runner image's Node 24 may predate the `engines` floor of 24.22.3, Payload's minimum) and the pnpm store cache, then `pnpm install --frozen-lockfile`.

Every third-party action in the workflows and composite actions is pinned to a full commit SHA with its version in a comment (`uses: actions/checkout@<sha> # v7.0.1`), because a tag can be moved to other code and `release.yml` holds `RAILWAY_TOKEN`. `tests/unit/actions-pinned.test.ts` fails on any tag or branch reference; `docs/legacy/security.md` (GitHub Actions) describes how to resolve a new tag to its commit when updating an action by hand.

`renovate.json` configures Renovate, which does nothing until the owner installs the Renovate GitHub App on the repo (`npx renovate-config-validator --strict renovate.json` checks a change). Once installed it groups minor and patch updates into one PR for `dependencies` and one for `devDependencies` and `packageManager`, groups GitHub Actions while keeping the full SHA and its version comment, opens no PR for major versions or for Next, Payload, Better Auth and Postgres until someone ticks them in the dependency dashboard (Payload carries the repo's patches), and leaves the `overrides`, `happy-dom`, Node and `engines` alone. It runs on Monday mornings, opens at most two PRs, waits until a version is 14 days old and never merges; security alerts stay with Dependabot. `renovate.json` counts as `offline` for the change scope.

| Job | Name | Limit | What it runs |
|---|---|---|---|
| `changes` | Cambios | 5 min | Decides which jobs this change needs (`scripts/ci/ci-scope.ts`), see below |
| `install` | Instalación | 10 min | The setup action, to check that `pnpm install --frozen-lockfile` passes; no job waits for it |
| `lint` | Lint y formato | 15 min | `pnpm lint`, `pnpm format:check` |
| `typecheck` | Tipos | 15 min | `pnpm typecheck`, then `pnpm generate:types` and `git diff --exit-code -- src/payload-types.ts` |
| `unit` | Unitarias | 20 min | `pnpm test` with `COVERAGE=unit`, then uploads its coverage report as `coverage-unit` (1 day) |
| `build` | Build | 20 min | The run's only `pnpm build`, with `.next/cache` cached by lockfile and `src/**` hashes; it packs `.next` without its cache into a zstd tarball (upload-artifact drops the symlinks into `node_modules`) and uploads it as the `next-build` artifact, overwritten on a re-run and kept 30 days so failed jobs can be re-run |
| `integration` | Integración 1/3 to 3/3 | 25 min | `pnpm test:integration --shard=<part>/3`, each part against its own empty `postgres:17.11` service and with `COVERAGE=integration-<part>`; inside a part the files still run one at a time because they share the database; each part uploads its coverage report (1 day) |
| `coverage` | Cobertura (informativa) | 10 min | After `unit` and `integration`, downloads every `coverage-*` artifact and runs `pnpm coverage:report`, which merges them into a per-folder summary on the run page; it continues on error and `Pruebas` does not wait for it (see [Test suites](../testing/test-suites.md)) |
| `e2e` | E2E 1/4 to 4/4, or «E2E novedades» | 40 min | In the `news` scope, a single part that runs only `tests/e2e/novedades.spec.ts`. Otherwise `pnpm test:e2e --shard=<part>/4`, each part with its own empty `postgres:17.11` service and one worker, on the Build job's build, which the composite action `.github/actions/next-build` unpacks into `.next` (`E2E_SKIP_BUILD=1`). Playwright shards by test count and the account specs, which come last, take about four times longer, so `PWTEST_SHARD_WEIGHTS=41:33:16:10` sets each part's share of the tests; part 1 then runs `pnpm test:e2e:dev-gate` (the app in dev mode: public, with `noindex`) on the same build; on failure each part uploads its Playwright report as `playwright-report-<part>` (7 days) |
| `lighthouse` | Presupuestos (Lighthouse CI) 1/4 to 4/4 | 40 min | `pnpm test:lhci` on a quarter of the pages each (`LHCI_SHARD`), against its own empty Postgres and on the Build job's build (`next-build`, `E2E_SKIP_BUILD=1`); the reports are uploaded as `lighthouse-<part>` (7 days) unless the run was cancelled |
| `audit` | Auditoría | 10 min | Dependency audit, see below |
| `pruebas` | Pruebas | 5 min | Aggregator |
| `pruebas-completas` | Pruebas completas | 5 min | Only on a push (to `main` or a `release/v*` branch) whose scope is `full`, after `Pruebas` passes: the marker the release gate looks for |

The `e2e` and `lighthouse` jobs install Playwright's Chromium through the composite action `.github/actions/chromium`, with a 20-minute limit on that step: it caches `~/.cache/ms-playwright` by Playwright version and runs `scripts/ci/playwright-chromium.sh` to install the browser, or only its system dependencies (`--cached`) on a cache hit. The runner image already has Google Chrome and almost all of its libraries, so the script first checks whether Chromium launches and calls apt only if it does not; each download or apt attempt has a 5-minute limit and is retried after 15 s and 30 s. This came after the Ubuntu mirrors' DNS failed for hours on 2026-11-11 and apt hung. The smoke workflow uses the same script.

Every job except `install`, `audit`, `coverage`, `e2e` and `lighthouse` depends only on `changes`, and they run in parallel; `e2e` and `lighthouse` also wait for `build`. Nothing waits for `install`: with the store cache each job installs in about 20 s, and waiting for it delayed every job's start by 30 s; when `pnpm-lock.yaml` changes, the jobs download the dependencies at the same time. The integration, E2E and Lighthouse jobs apply the committed migrations to an empty database; nothing uses schema push. The budgets run in parallel with the E2E job rather than after it, and neither compiles: Next is built once per run and every E2E and Lighthouse part downloads that build. See [Performance budgets](../testing/performance-budgets.md).

### Change scope

The `changes` job decides which jobs a change needs. On a pull request it lists the files of the PR (`git diff --name-only --no-renames HEAD^1 HEAD` on the merge commit, so a moved file shows both its old and new path) and pipes them to `scripts/ci/ci-scope.ts`, which writes `scope` and `jobs` (JSON) to `GITHUB_OUTPUT`. Each job runs only when its name is in `jobs`. The highest scope among the files wins:

| Scope | Files | Jobs |
|---|---|---|
| `docs` | `docs/`, `openwiki/`, and Markdown anywhere except `src/` and `public/` | `install`, `lint`, `unit` (some unit tests read documents), `audit` |
| `news` | `src/lib/news/news.json` alone (a new capture or a change to the page itself is `full`) | `install`, `lint`, `typecheck`, `unit`, `build`, `e2e` (only the `/novedades` spec), `audit` |
| `offline` | What never enters the build or the E2E and Lighthouse servers: the checklist import scripts under `scripts/import/`, the redirect and links-audit scripts (`scripts/links-audit.ts` and everything under `scripts/links-audit/`), hooks and a few other scripts (the release review and its plan, `changelog` with its plan and PR helpers, `news-plan`, `stale-pages-notice`, `seed-site-copy`, `refresh-game-data`, `dungeon-notes`, `payload-script`, `media-sizes`, `old-game-images`, `zone-backgrounds`, `create-migration`, `migration-snapshots` and the `build-*` image scripts), `tests/unit`, `tests/integration`, fixtures except the zone backgrounds in `tests/fixtures/zones/` (the E2E and Lighthouse seeds use them, so they run the build, the E2E and the budgets), the Vitest configs (including `vitest.coverage.mts`), ESLint, lefthook, gga and Prettier configs, `.mcp.json`, `skills-lock.json`, `renovate.json`, `.env.example`, `.claude/`, `.railway/` | `install`, `lint`, `typecheck`, `unit`, `integration`, `audit` |
| `full` | Everything else, including anything unrecognized | every job: the `offline` ones plus `build`, `e2e` and `lighthouse` |

`news` and `offline` together count as `full`, because neither runs everything the other needs. An empty file list or a PR diff that cannot be computed runs everything (`CI_SCOPE_FULL=1`).

On a push (to `main` or a `release/v*` branch) the job checks out 50 commits and runs `ci-scope.ts --main <commit before the push>`. `mainScope` takes the pushed files; if they are only `docs` or `news`, it walks back through `main` adding each commit that is also only `docs` or `news`, up to the first one with code, so one green reduced run covers all of them, including news that failed on an earlier push. The result is the reduced `docs` or `news` run, or `full`: there is no `offline` level on `main`, because the release needs a full run on the last commit with code. A missing earlier commit (rewritten history, short clone) means `full`. The audit runs in every scope, so a new critical advisory blocks every PR. A new script under `scripts/` counts as `full` until it is added to the offline list. If the script writes no `jobs`, the job fails. `tests/unit/ci-scope.test.ts` covers the rules.

### Pruebas

`Pruebas` runs with `if: always()` and needs every job except the informative `coverage`. It fails when `changes` did not succeed, when any job failed or was cancelled, or when a job that `changes` listed in `jobs` did not succeed; a skipped job passes only when `changes` did not ask for it. It prints the scope and each job's result. Branch protection requires it. Since a reduced run on `main` also ends in a green `Pruebas`, the release workflow runs `scripts/ci/release-gate.ts`, which requires `Pruebas` green on the release branch's commit being released and `Pruebas completas` green on it or on an earlier commit with only documentation (`CHANGELOG.md` included) and news changed since; when that full run is still running it says to wait for it. See [Deployment and releases](../operations/deployment.md).

### Dependency audit

The `audit` job reads `pnpm-lock.yaml` only; it does not install anything.

- `pnpm audit --prod --audit-level critical` fails the job. A new critical advisory in a production dependency blocks every PR until it is fixed or explicitly accepted, on purpose: it means production has a known critical hole.
- `pnpm audit --prod --audit-level high` only adds a warning annotation, so a fresh high advisory does not freeze the repo while it is assessed.
- Dev-only advisories do not count; they never reach the server.

Transitive security fixes are applied as `overrides` in `pnpm-workspace.yaml` (pnpm 11 ignores the `pnpm` field of `package.json`). Current overrides: `dompurify` (via the admin's Monaco editor), `happy-dom` (via `@lexical/headless`; it is also a direct dev dependency at the same version, because the HTML helpers kept in `scripts/import/` for the checklist import parse untrusted HTML with it), `esbuild` scoped to `@esbuild-kit/core-utils`, `minimatch@10` scoped to the 10.x line, because ESLint plugins still call minimatch 3 as a function and 11.x no longer allows that, and `vite` 8.3.8 (via `@sentry/nextjs` and `vitest`), added on 2026-12-17 for a critical advisory about Vite's network-exposed dev server, which the site never runs, so the audit job stays green. `docs/legacy/security.md` records the accepted dependency risks and, since 2026-12-07 also holds the member accounts threat model (what is protected, trust boundaries, the rule and task for each threat, where Premium is checked and a review checklist) ahead of its dependency section; since the accounts landed each threat row names the code and the test that cover it, and it adds rows for the unfinished feature's public exposure, a spoofed client IP, the E2E mail outbox and extra accounts and quota burn (the daily, per-IP and per-network sign-up caps, the per-browser limit and account blocks; see [Sign-up limits and account blocks](../members/sign-up-limits-and-blocks.md)). Its session theft row now also names the device limit on free accounts, and its progress API row the read-only characters without Premium (see [Premium entitlements and billing](../members/premium-and-billing.md)). Its accepted list has been empty since 2026-12-23, when `pnpm audit` reported nothing: the Dependabot alerts closed on 2026-12-22 raised `@sentry/nextjs` to 11.11.0 (the first release whose build plugins take `glob` 14) and `@lhci/cli` to 0.16.1 (`basic-ftp` 6), with `semver` fixed in the lockfile alone, and the last two accepted entries left because GitHub withdrew the `deepmerge` advisory and narrowed the `minimatch` one to versions 7 to 11, which leaves the ESLint plugins' `minimatch` 3 outside it. A new accepted risk needs the advisory, its severity, where the package comes from, why it is accepted and what lets it be dropped. `patchedDependencies` in `pnpm-workspace.yaml` holds the repo's own patches to `payload` and `@payloadcms/ui` 3.97.0; pnpm fails the install when a new version no longer takes a patch.


## Related pages

- [Test suites](../testing/test-suites.md)
- [Deployment and releases](../operations/deployment.md)
- [Local development](local-development.md)
- [Performance budgets](../testing/performance-budgets.md)
- [Release review](release-review.md): `pnpm review:release`, the AI review of everything entering a release, run by hand before `release.yml`
