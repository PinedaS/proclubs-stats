**English** | [Español](CONTRIBUTING.es.md)

# Contributing

Thanks for helping. This repository stores and displays statistics for our EA SPORTS FC Pro Clubs teams. The whole team uses it, so each change goes through review before publication.

Before starting, read these documents.

- [README.md](README.md) explains what the project is and how it is organized.
- [Architecture](docs/architecture.md) covers the collector, database, dashboard, and security.
- [CLAUDE.md](CLAUDE.md) describes the current rules and decisions and why they were made.

Refer to the [decision log](docs/decision-log.md) (in Spanish) when you need the full history of decisions and measurements. If something in the code looks odd, chances are it is explained there.

## 0. What to work on

The [public board](https://github.com/users/PinedaS/projects/1) has pending tasks, reported bugs, and ideas in four columns: Pendiente (To Do), En curso (In Progress), En revisión (In Review), and Hecho (Done). Before starting, check whether an issue exists. If needed, open one using the appropriate template, "Reportar un error" (Report a Bug) or "Idea o mejora" (Idea or Improvement), and comment that you will take it.

## 1. Workflow

We use **GitHub Flow**, with a single permanent branch, `main`, always ready to publish. Each task has a short-lived branch that goes through a pull request and is deleted afterward. We do not use Git Flow (`develop`, `release/*`, `hotfix/*`). We have one dashboard, which publishes automatically when a change reaches `main` and touches `dashboard/` or `pages.yml`. Versions are marked with tags (`vX.Y.Z`) instead of branches.

```mermaid
flowchart LR
  T["Task<br/>(issue #N)"] --> B["Branch<br/>task-N-topic"] --> PR["Pull request<br/>Closes #N"] --> CI["CI passes"] --> R["Owner's<br/>approval"] --> M["Squash merge<br/>to main"] --> P["Published automatically<br/>(dashboard)"]
```

1. **Create a branch** from `main` called **`task-<N>-<topic>`**. Use the task number followed by two or three lowercase words separated by hyphens, for example `task-21-weekly-goals-chart` or `task-34-fix-rival-division`. If you are not a collaborator, fork the repository and create the branch there.
2. **Make your changes** and test them (section 3).
3. **Open a pull request (PR)** against `main` and fill in the template.
4. **Wait for review.** `main` is protected. A PR must be approved by the repository owner (`CODEOWNERS`). Deleting `main` and rewriting its history by force pushing are disallowed.
5. Once the PR is merged, GitHub Pages publishes the dashboard if `dashboard/` or `pages.yml` changed.

**All merges are squash merges.** GitHub combines the PR's commits into one commit on `main` with the PR title. The repository permits only this merge method and deletes the branch automatically afterward. With one commit per PR, `main` history is easy to read and revert. You can make as many commits as you like on your branch.

Keep each PR to one topic. If you fix two separate things, open two PRs.

**Every PR closes a task on the board**, with Dependabot PRs automatically exempted by CI. Write "Closes #N" in the description. GitHub recognizes the English *Closes*, *Fixes*, or *Resolves*. "Cierra #N" does not link the task. Open a task first even for wording or a small fix so there is no need to decide case by case. CI verifies this in "Tarea del PR" (PR Task). The task moves automatically to "En revisión" when the PR opens and to "Hecho" when it merges.

**The rule applies to everyone, including the repository owner.** Nobody pushes changes directly to `main`. The owner can merge their own PR without a second approval, since nobody can approve their own PR, and only when CI passes.

### If you use AI agents (optional)

Using agents is optional. If you work with one or more, use one writer per branch and directory at a time, and one branch and one `git worktree` per parallel task. All changes follow the process in section 1 (task, branch, PR, CI, review, and squash merge). How to coordinate or delegate between agents is personal configuration and is kept outside the repository.

## 2. Set up the environment

You need **Node.js 22** (≥ 22.18), **Docker** (for SQL tests), and **Python 3** (only to serve the dashboard locally). On Windows, use **WSL** (Ubuntu) if possible.

```bash
git clone https://github.com/PinedaS/proclubs-stats.git
cd proclubs-stats/collector && npm ci
```

**Development requires no keys.** The dashboard reads the real database using the read-only public key already in `dashboard/config.js`. Only the collector in GitHub Actions uses the write key. Do not ask for it or store it in the repository.

## 3. Test before opening a PR

| What changed | How to test it |
|---|---|
| Dashboard (`dashboard/`) | Run `python3 -m http.server 8778 -d dashboard` and open http://127.0.0.1:8778/. Check both clubs, the tab you changed, and the mobile layout at 375 px. Nothing should overflow. |
| Collector (`collector/`) | `cd collector && npm run typecheck && npm test` |
| Bot (`bot/`) | `npm run test:bot` and the queries in [bot/README.md](bot/README.md) |
| Database (`supabase/`) | `bash supabase/tests/run_tests.sh` (disposable Postgres in Docker) |
| Everything together | `cd collector && npm run test:integration` |

CI (`ci.yml`) runs on PRs and pushes to `main`. In addition to manual dashboard checks, run `npm run test:ui` (see [Browser tests](#browser-tests)). PRs with failing CI are not reviewed.

Check dashboard JavaScript syntax with `node --check dashboard/app.js`.

**Code quality.** At the repository root, after `npm ci`, run `npm run lint` (ESLint detects common mistakes), `npm run format` (Prettier applies consistent formatting, while `npm run format:check` only checks it), and `npm run typecheck` (TypeScript checks dashboard JavaScript types without compiling, and JSDoc can clarify ambiguous types). Collector tests require **minimum coverage** of 80% for lines and branches and 90% for functions (`npm run test:coverage` in `collector/`). Falling below those thresholds fails the "Colector" (Collector) check and blocks merging into main. Dashboard calculations (Best Player formula, regressions, lineup, "Con el balón" (On the Ball), seasons) live in `dashboard/calc.js` with no DOM and are tested with mock data (`dashboard/test/`, `npm run test:dashboard`, minimum 95% line and function coverage and 75% branch coverage). `golden-best.json` saves the Best Player scores for those data. Regenerate it with `UPDATE_GOLDEN=1 npm run test:dashboard` when a formula change is intentional and approved. An accidental change fails the test. CI also runs `npm run test:scripts`, `node .github/scripts/check-metrics.mjs`, and `npm audit` (for high or critical dependency vulnerabilities). CodeQL analyzes the code in its own workflow.

## 4. Project rules

This is the source for the contribution rules, with or without agents. `CLAUDE.md` adds context and how to work with the owner, and `docs/decision-log.md` keeps the reasons.

### Data

- **Save and display EA data as received.** Do not correct or adjust it. Flag unusual cases (abandoned matches, late joiners, partial data) with labels and keep the original numbers.
- **Mark experimental data with `*`.** Data from EA's undocumented counters (`match_event_aggregate`) are approximations. Mark the label with `*` and the code with `exp: true`. They can be used in comparisons, charts, and the formula at full weight.
- **Calculate measured values live.** Code holds only decided parameters (weights, caps, minimums), never measured figures. Text must not quote fixed measured figures either.
- **Verify before making claims.** Check new data against official data or the game before using it. Community research is useful, but claims without EA confirmation should be marked "sin confirmar" (unconfirmed).
- **Changes to the "Mejor jugador" (Best Player) formula require the owner's approval.** The team decides the criteria, weights, and minimums. Include a simulation with real data in any proposal, showing how scores and ranks change. Suggest changes to a metric or criterion only if it meets the [evidence rule](tools/evaluate-formula/README.md#3-decidir-si-algo-cambia-la-regla-de-evidencia). Anything else remains a lead.

### Dashboard

- **A club never mentions the other club.** Outside the club selector, no text, Novedades (What's New) item, or code comment names another club or players from any particular club.
- **Write team-facing text in Spanish** and omit EA codes. Translate English technical terms in parentheses. Say "posición" (position), not "rol" (role), and show dates in Colombia time.
- **When you change a section,** also review its design, repeated content, text length, and collapsible parts.
- **Colors.** Never use two similar colors in a chart. Use `personColor()` or the validated palette (`--s1`…`--s5`, `--pa`/`--pb`) without inventing shades. From the sixth color on, use gray. Always add text or a legend alongside color.
- **No dependencies.** Use HTML, CSS, and JavaScript without compilation or external libraries.
- **CSP.** `index.html` allows only the project's own code, connections to Supabase, and images from Supabase and EA. If you need another origin, add it there and explain it in the PR.
- **GitHub Actions.** The repository allows only official GitHub actions (`actions/*` and `github/*`, such as `github/codeql-action`). Third-party actions cannot run.
- **What's New.** Every user-visible change gets an entry at the top of `dashboard/changelog.js` with the next version (see "Versions") and the date in Colombia (UTC−5). Describe the change without attributing it to anyone. A purely technical version has `internal: true` and is not shown. If it mixes both, `changes` lists only what the team notices.

### Versions

We use **semantic versioning** ([SemVer 2.0.0](https://semver.org/lang/es/)), in `MAJOR.MINOR.PATCH` format.

| During beta (`0.y.z`) | Bump | Example |
|---|---|---|
| New feature or section, change to the Best Player formula, or change to which data is shown or how it is calculated | **MINOR** (`0.55.3` → `0.56.0`) | A new chart or criterion |
| Fix, correction, wording, name, design, or performance | **PATCH** (`0.55.3` → `0.55.4`) | Incorrectly displayed data or clearer wording |

- **1.0.0** ends the beta and freezes the formula. From then on, bump **MAJOR** for a formula change or removal, MINOR for a new feature, and PATCH for a fix.
- If a PR mixes both types, use the larger bump (MINOR).
- Use one What's New entry per published version. If two PRs publish together, group them.
- **The bot has a separate version** with the same rules. The first entry in `bot/novedades.js` matches `bot/package.json` (`cd bot && npm version X.Y.Z --no-git-tag-version`). Bump it on code changes, without a tag or Release. On startup with a new version, the bot posts the changes in a group. With `internal: true`, it skips the post.
- **The dashboard, collector, and database share a version** and are published together from `main`. The current version is the first entry in `dashboard/changelog.js`. `collector/package.json` must match (`cd collector && npm version X.Y.Z --no-git-tag-version`).
- **CI checks the version** (`.github/scripts/check-version.mjs`). It fails if the two versions differ, the format is not X.Y.Z, or a PR changes `dashboard/`, `collector/src/`, or a migration without a version bump. Documentation, test, and CI-only changes need no bump. The reviewer decides whether to bump MINOR or PATCH.
- **Publishing.** After merging, the owner creates the `vX.Y.Z` tag at the `main` commit (`git tag -a vX.Y.Z -m "…" && git push origin vX.Y.Z`). `release.yml` automatically publishes the GitHub Release with the What's New notes (as a pre-release while the version begins with 0). The `v*` tags are protected. Only the administrator can create, move, or delete them.
- Database migrations have their own numbering (001, 002…). It tracks the order of schema changes. If a version includes a migration, mention it in the notes.
- Older versions (v1.0–v2.62) were renumbered on 2026-12-01. Each entry keeps its old number in `formerly`, which matches the commits and `docs/decision-log-archive.md`.
- **Render EA text as text.** Never insert EA data as HTML. Use `el()` from `dashboard/ui.js`.

### Database

- **Each new migration gets a new file** in `supabase/migrations/` with the next number. Never edit an applied migration.
- Add tests in `supabase/tests/01_schema_test.sql`.
- **Explicit permissions.** Each new table or view needs RLS and a grant to `anon` if the dashboard reads it. Never expose `match_raw`.
- **Functions called per row in large views** use simple SQL without `SET` or subqueries so Postgres can inline them (see migration 028). This is why the `function_search_path_mutable` warning on `event_sum` and `filtered_player_matches` is expected.
- **Published fingerprints.** If a migration changes the RPC used by the workflow and audit, apply the schema before running the updated workflow. The 041 transition and rollback procedure is in [Fingerprints](docs/fingerprints.md#3-despliegue).
- **The owner applies migrations** after merging, either in the Supabase SQL Editor or via Claude's Supabase plugin. Mention it in the PR.
- **New collector features.** Group the database changes for each feature in one file and one transaction where possible. If it takes several files, keep the code disabled until `schema_features()` confirms all pieces are present. Add the feature's key in its final migration.
- **Deployment.** Pause the collector with `gh workflow disable "Colector"`, wait for runs in progress to finish, and apply the migrations. From `collector/`, with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the environment, run `npm run check-schema`. Resume with `gh workflow enable "Colector"` only on exit code 0. This check is also required when resuming after a recovery or rollback.
- **Claude's Supabase plugin** (owner's decision on 2026-12-02) has full access to the real database. Treat it like the admin key.
  - **Allowed.** Read-only analysis queries, security and performance reviews (*advisors*), logs, and documentation searches.
  - **Writes only through approved migrations.** The file must be in `main` (with a task and PR) before it is applied. Never run SQL that writes outside a migration.
  - **Never.** Create projects or branches (they cost money, against the zero-cost rule), accept charges, pause or restore the project, deploy edge functions, or delete data.

### Security and privacy

- **The repository is public.** Never upload keys, tokens, passwords, `.env` files, unencrypted backups, or third-party data (gamertags or player IDs from other clubs). Test fixtures are anonymized with `collector/scripts/anonymize.ts`. Issues must not include player names or pending security settings either.
- **Secrets are in the `produccion` environment**, which provides them only to workflows that run on `main`. Workflows on other branches or in PRs deliberately receive none.
- Changes to `.github/workflows/` get extra review because they run on GitHub with repository permissions.
- **CI checks each PR** (`.github/scripts/check-code.mjs`). It fails if code includes hard-coded player names or IDs, comparisons with fixed IDs (`person_id === 9`), or new dependencies. If your change really needs this, explain it in the PR.
- **Data is checked against EA daily** (migration 030). Any difference between saved data and original EA JSON shows in the dashboard ("¿Los datos son confiables?" (Can you trust the data?)) and triggers an alert to the owner.

### Practical details

- On Windows, use **Node** for scripted replacements that contain accents. PowerShell 5.1 reads `.ps1` files as Windows-1252 and corrupts accents.
- **Commits, PR titles and descriptions, filenames, and branch names must be in English.** Use the imperative in commits, for example "Add the goals chart" or "Fix the rival division". Commits before 2026-12-22 are in Spanish.
- **The README, this guide and the architecture exist in English and Spanish** (`file.md` and `file.es.md`). Update both in the same PR; CI compares their structure. The other documents are in Spanish.

## 5. Questions

Open an issue or ask the repository owner before starting something large, so you do not spend time on work that was already decided another way.

### Browser tests

From the root, run `npm ci --ignore-scripts`, `npx playwright install --with-deps chromium --only-shell`, and `npm run test:ui`. The test serves the dashboard on 127.0.0.1:8786 with two simulated clubs without matches. It checks navigation at 375 and 1280 px. The time to detect the header is approximate and excludes Supabase latency.
