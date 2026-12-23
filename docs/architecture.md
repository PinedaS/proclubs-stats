**English** | [Español](architecture.es.md)

# Technical documentation

A fully automatic, free system. It captures statistics for one or more EA SPORTS FC Pro Clubs teams, stores them in Postgres and shows them on a static website.

The dashboard and the documents below are in Spanish. When this guide quotes a dashboard label, it keeps the Spanish text and adds a translation.

- **For the team:** [user-guide.md](user-guide.md).
- **Data provided by EA:** [ea-data.md](ea-data.md).
- **Changing club or game:** [season-change.md](season-change.md).
- **Current decisions:** [CLAUDE.md](../CLAUDE.md). **History of decisions and measurements:** [decision-log.md](decision-log.md).

## 1. Overview

```mermaid
flowchart LR
  EA["EA public API<br/>proclubs.ea.com/api/fc"]
  subgraph Supabase["Supabase (Free plan)"]
    CRON["pg_cron + pg_net<br/>every 5 min"]
    DB[("Postgres<br/>tables, views and functions")]
    V["Vault<br/>GitHub token"]
  end
  subgraph GitHub["GitHub (public repo)"]
    GA["Actions: collect.yml<br/>Node 22 collector"]
    PG["Pages<br/>dashboard/"]
    BK["backups branch<br/>encrypted backups"]
  end
  U["Team<br/>(browser)"]

  CRON -- "workflow_dispatch<br/>(token in Vault)" --> GA
  V -.-> CRON
  GA -- "GET without a key<br/>(proclubs-sdk)" --> EA
  GA -- "upsert with the secret key<br/>(service_role)" --> DB
  U -- "HTML/JS" --> PG
  U -- "REST with the publishable key<br/>(anon + RLS: read-only)" --> DB
  DB -- "backup.yml (3 per week)" --> BK
```

**Why it works this way:**
- **Postgres** instead of JSON files: for the flexibility of SQL and to support several seasons and clubs.
- **Triggered from Supabase:** GitHub's cron proved unreliable (1 of about 25 runs on 2026-11-11). The cron in `collect.yml` (minutes 7 and 37) remains as a fallback.
- **Dashboard with no build step or dependencies:** native HTML, CSS and JS. There is no CDN or build step that can break.
- **Zero cost:** free plans only. See CLAUDE.md §2.

## 2. A collector run

Before going through the clubs, the collector queries `schema_features()` once and enables season tracking only if all its pieces are available.

```mermaid
sequenceDiagram
  autonumber
  participant S as Supabase pg_cron
  participant G as GitHub Actions
  participant C as Collector
  participant E as EA API
  participant D as Postgres

  S->>G: POST workflow_dispatch (every 5 min)
  G->>C: npm run collect (goes through EA_CLUB_NAMES)
  C->>D: collector_runs: running
  C->>E: find the club by exact name
  loop league, playoff, friendly
    C->>E: clubs/matches (max. 10)
    C->>D: match_raw (raw JSON, first)
    C->>D: matches, accounts, player_match_stats (upsert)
  end
  C->>E: overallStats + ranking of each new rival
  C->>D: rival rating and division, raw snapshot (ea_snapshots)
  C->>E: members/stats
  C->>D: member_snapshots (daily snapshot)
  C->>E: overallStats + season ranking
  C->>D: club_snapshots and division on new matches (up to 6 h)
  opt Tracking enabled by schema_features
    C->>D: tracking state and confirmed season change
  end
  C->>E: clubs/info, playoffAchievements, members/career/stats
  C->>D: ea_snapshots (raw data of the day)
  C->>D: collector_runs: success / error
```

**Rules:**
- **Idempotent:** matches, accounts and snapshots are saved with an *upsert* (insert or update) on their natural key. Repeating a capture keeps a single record per key and adds a new run to the history.
- **No unnecessary writes (048):** EA returns the same matches in every capture. The collector compares the fingerprint of each one with `match_raw.capture_hash` and only writes those that changed. The fingerprint covers the EA JSON (without `timeAgo`) and the normalized rows, and it is written last: if it is empty, the capture was left incomplete and the match is saved again. After correcting a recent match by hand, set it to null to force a new capture.
- **Raw data goes first:** if the match can be identified, `match_raw` is saved before normalizing. If normalization fails, the JSON is available for reprocessing.
- **Failures:**
  - If EA fails for one match type, the failure is recorded and the others continue.
  - If the database fails, the run stops.
  - Any failure marks the run as `error` and the process exits with a non-zero code. GitHub sends an email and, if the `DISCORD_WEBHOOK_URL` secret exists, a Discord alert is also sent from the 9th consecutive failure.
- **Supplementary data** (rival rating and division, clubs/info, playoffs, career): an EA failure is only written to the log.
- **Divisions:** our own division and the rival's are recorded only on new matches up to 6 hours old. An older match may have been played in another division.

### Collector code (`collector/src`)

| File | Responsibility |
|---|---|
| `main.ts` | Entry point: reads the configuration and runs `collect()` for each club. |
| `config.ts` | Environment variables validated with Zod. |
| `ea-source.ts` | `MatchSource`: interface to EA (`proclubs-sdk`). Tests replace it with a double. |
| `domain.ts` | Match types, normalized rows and shared data contracts. |
| `seasons.ts` | Detects signs of a reset and decides whether the season change is confirmed. |
| `collect.ts` | Orchestrates a run (dependency injection). |
| `transform.ts` | **Pure** transformation from a raw match to rows. Tested with a real, anonymized JSON. |
| `club.ts`, `members.ts` | Daily snapshots of the club and its members. |
| `repository.ts` | `StatsRepository` (Repository pattern) on Supabase. |
| `backup.ts` | Exports the tables, checks that their keys match and generates the restore SQL. |
| `alerts.ts` | When to alert Discord. |

## 3. Data model

```mermaid
erDiagram
  clubs ||--o{ matches : "plays"
  clubs ||--o{ club_snapshots : "daily snapshot"
  clubs ||--o{ member_snapshots : "daily snapshot"
  clubs ||--o{ ea_snapshots : "raw data of the day"
  clubs ||--o{ match_raw : "raw JSON per match"
  clubs ||--o| club_season_watch : "private tracking"
  matches ||--o{ player_match_stats : "players"
  accounts ||--o{ player_match_stats : "EA account"
  persons ||--o{ accounts : "one person, several accounts"
  clubs o|--o{ collector_runs : "runs"
  clubs ||--o{ club_seasons : "game seasons"

  club_seasons {
    bigint club_id PK
    int season_no PK
    timestamptz started_at
    timestamptz ended_at
    text detected_by
    timestamptz expected_end_at
    bool started_at_estimated
    jsonb evidence
  }

  clubs {
    bigint club_id PK "changes with each game"
    text name
    text season
    text platform
  }
  matches {
    text match_id PK
    bigint club_id FK
    text match_type
    timestamptz played_at
    text outcome
    int goals_for
    int goals_against
    int opponent_skill_rating
    int club_skill_rating
    smallint club_division
    smallint opponent_division
  }
  player_match_stats {
    text match_id PK
    text player_id PK
    text position
    int archetype_id
    numeric rating
    int seconds_played
    int game_time
    jsonb event_counts
  }
  accounts {
    text player_id PK "EA account ID"
    bigint person_id FK
    text last_known_name
  }
  persons {
    bigint person_id PK
    text display_name
  }
  match_raw {
    text match_id PK
    bigint club_id FK
    jsonb payload
  }
  club_snapshots {
    bigint club_id PK
    date snapshot_date PK
    int skill_rating
    smallint current_division
    int season_promotions
    int season_relegations
    jsonb raw
  }
  member_snapshots {
    bigint club_id PK
    text member_name PK
    date snapshot_date PK
    int pro_overall
    jsonb raw
  }
  ea_snapshots {
    bigint for_club_id PK,FK
    bigint club_id PK
    text endpoint PK
    date snapshot_date PK
    bool is_opponent
    jsonb payload
  }
  collector_runs {
    bigint run_id PK
    bigint club_id FK
    text status
    int matches_new
    text error_message
  }
```

- **Identity:** a player's key is their EA `player_id`, because the name can change. A **person** groups several accounts: someone who plays on both PC and PS5 is joined with `merge_persons()`. Rankings are per person.
- **Raw captures:** the JSON of saved responses is kept in `match_raw.payload`, `club_snapshots.raw`, `member_snapshots.raw` and `ea_snapshots.payload`. EA's undocumented counters (`match_event_aggregate_*`) are stored in `player_match_stats.event_counts`. `match_raw` is linked to the club and has no foreign key to `matches`, so it can be saved before normalizing.
- **Experimental data:** calculated in the `v_player_match_stats` view with `event_sum(event_counts, codes)` and the `_exp` suffix. The codes and their comparison with official data are in `ea-data.md`.
- **Game and season:** `clubs.season` is the game (FC27) and `club_seasons` stores the seasons within it.
  - EA does not provide the number or the dates. With `schema_features().season_watch` enabled (039), the collector compares the counter reset with the calendar and looks for independent confirmation. Without tracking, that run does not evaluate the season. It persists the tracking state in `club_season_watch` and uses `advance_club_season()` to confirm the change in one transaction (035). Migration 036 defines the administrative functions that correct and revert a reset.
  - The dashboard filters a season by its date range, with the same `p_from`/`p_to` as every function.
- **Crest:** `clubs.crest_asset_id` and `team_id` come from `currentSeason.clubInfo`. The image and the division icons are loaded from EA's public addresses, as documented by the community.
- **EA values as received:** the division is stored with EA's number; the dashboard shows one less, like the game. The average rating and MVP % are EA's, unweighted.
  - **Since 26 Nov 2026, EA mixes two scales in the current division:** the old one (1 = Elite … 6 = 5th) and one with two numbers per division (1–2 = Elite … 9–10 = 4th, 11–12 = 5th), depending on the club. Since everyone starts each season in the 5th, the real division (old scale) = 6 − promotions + relegations in the season (verified with 109 clubs). `api.js` (`loadDivisionContext`, `resolveDivision`, `normalizeDivisions`, `DIVISION_X2_FROM`) loads those counters (`club_snapshots.season_promotions/season_relegations` for the club (038), `v_opponent_snapshots.season_promotions/season_relegations` for rivals, migration 029). When it reads `current_division`, `club_division` and `opponent_division` with a later date, it chooses the reading (the number or ⌈number/2⌉) that matches them. A number ≥ 7 always belongs to the new scale. A number ≤ 6 without counters is left without a value, except for our own club from season 3 onwards, which is read on the old scale. The original is kept in `*_ea`. `bestDivision` stays on the old scale. The collector (`club.ts`) does the same only to calculate the best division; everything in the database stays as received. That is why "Comparar → División" (Compare → Division) is calculated in the browser.

### Analysis functions (RPCs read by the dashboard)

`api.js` queries tables and views with `GET` and calls remote functions (RPC) with `POST /rest/v1/rpc/<function>`. The functions for statistics by person or position share the filters for match types, dates, club and exclusion of abandoned matches. Views and status functions have their own queries.

| Function or view | Purpose |
|---|---|
| `v_player_match_stats` | One player in one match, with context (division, rival rating, abandonment, experimental data). |
| `person_stats` | Totals and rates per person (Ranking). When Ranking is filtered by position or archetype, `personStats` (`calc.js`) does the same calculation in the browser with `v_player_match_stats`: if one changes, the other must change too. |
| `relative_stats` | Indices relative to the position: 100 = average for the position or archetype. |
| `person_split_stats` | Compare: match type and players on the pitch. Groups by rival, division and number of human rivals are calculated in the browser (`clientSplitRows`). |
| `relative_stats_detail` | The same indices for each position or archetype. `relative_stats` uses it. |
| `person_records` | Records and streaks. |
| `v_member_latest`, `member_snapshots`, `v_member_profile` | Latest member snapshot, history of overall ratings and Pro profile. |
| `v_reconciliation` | Reconciliation between EA totals and captured records. |
| `v_opponent_snapshots`, `v_opponent_player_stats` | Historical context of the rival and performances of its human players without identifying them, with data for Con balón (On the ball) (033), archetypes (034) and recoveries by zone (044). |
| `rival_daily_totals` | Sums of the outfield rivals per day (Colombia time) and position, from every club (052). It is the reference for Mejor jugador (Best player). pg_cron fills it with `refresh_rival_totals()`: the last days every 30 min and everything once a day. It is derived, so it is not in the backup. |
| `clubs`, `club_snapshots`, `club_seasons`, `v_club_season_status` | Selector, club snapshots, season dates and public tracking status (035). |
| `matches`, `player_match_stats` | Scores, detection of new matches and player minutes. |
| `v_collector_status` | Latest status of the automatic capture. |
| `integrity_report(p_club_id)` | Comparison between the normalized rows and the stored JSON, cached in `integrity_cache`. |
| `dispatch_status()` | Status of the trigger from Supabase (without exposing the token). |

Compañeros (Teammates) is calculated in the browser from `v_player_match_stats`; migration 046 removed the functions and views nobody used any more. The audit and the fingerprint publication query `raw_match_capture_hashes()` (037). `raw_match_hashes()` (032) is still available for the original fingerprint. [Fingerprint methods](fingerprints.md)

## 4. Security

```mermaid
flowchart TB
  subgraph anon["Publishable key (dashboard, anyone)"]
    R1["SELECT on statistics tables and views"]
    R2["EXECUTE on analysis functions<br/>and on count_view (051)"]
  end
  subgraph no["anon CANNOT"]
    N1["Write to any table directly"]
    N2["Read match_raw, ea_snapshots or error_message"]
    N3["Run merge_persons, purge_club or dispatch_collector"]
  end
  subgraph svc["Secret key (only in GitHub's produccion environment)"]
    S1["Writes to every table"]
  end
```

- **RLS** (row-level security) on every table, with explicit permissions (migration 004): new tables are not exposed by default.
- **XSS:** the dashboard inserts all EA text as text, never as HTML (`el()` in `ui.js`).
- **Secrets:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BACKUP_PASSPHRASE` and `DISCORD_WEBHOOK_URL` (optional) live in GitHub's **`produccion` environment**, not at repository level. The environment hands them only to the `main` branch, and only the jobs that declare it (`collect`, `backup`, `restore-drill` and `integrity`) receive them. A workflow pushed to another branch or in a PR therefore cannot read them (verified on 2026-12-01 with a test branch: the job that requested the environment was rejected). The GitHub token that triggers the collector is in Supabase Vault. None of this goes in the repository, which is public.
- **Protected `main` branch** (*ruleset* "Proteger main"): a PR is mandatory, with 1 approval and a review by `CODEOWNERS` (the owner). The approval is dismissed if there are new pushes, and the branch cannot be deleted or have its history rewritten. Only the administrator role can bypass the rule. The workflow token is read-only by default and cannot approve PRs.
- **Backups:** encrypted with AES-256 before being published to the `backups` branch. The branch holds the latest 36 (about twelve weeks), and each backup is a new commit: the branch is protected (*ruleset* "Proteger backups": it cannot be deleted or rewritten), so earlier ones remain in the history. After each backup, `restore-drill.yml` checks that it can be restored. They **do not include** the Vault token: after a total loss, it would have to be stored again.
- **Data integrity (030):** `integrity_mismatches()` reads every value again from the raw JSON (`match_raw`) with an implementation independent of `transform.ts` and compares it with `matches` and `player_match_stats`. `integrity_report(p_club_id)` summarizes it and can be run with the public key: the dashboard shows it at `#verificacion` ("¿Los datos son confiables?" (Is the data reliable?), linked in the footer) so anyone can run it. `integrity.yml` runs it daily and fails (email) if anything does not match. When applied on 2026-12-01: 124 matches, 328 records, 0 differences.
- **Hardening (031, 2026-12-01, after an audit):** `integrity_report` stores its result in `integrity_cache` (RLS without policies: nobody reads it directly) and reuses it for 5 minutes per club, so calling it in a loop does not saturate the free compute (~0.5 s per calculation). Unneeded permissions (`TRUNCATE`, `TRIGGER`, `REFERENCES`) were removed from 5 views. The dashboard has a CSP (*Content Security Policy*) in `index.html`: only its own code, connections to Supabase, and images from EA. If another origin is added, it must be included there. On GitHub, workflows for PRs from forks always need approval, and only GitHub's own actions are allowed.
- **Independent audit (032, 2026-12-01):** `raw_match_hashes()` (public key) returns the SHA-256 fingerprint of `match_raw.payload::text` (normalized jsonb, so it is stable), without its content. `fingerprints.yml` publishes them to the `huellas` branch (append-only; ruleset with no deletion or *force push*). `collector/scripts/audit.ts` (`npm run auditar`, no keys) compares live EA data with the database, and today's fingerprints with the published ones. Guide: `docs/data-audit.md`.
- **Automatic PR review (`.github/scripts/check-code.mjs`, CI job "Revisión de código"):** fails if the dashboard or collector code contains hand-written player names or account IDs (it reads them from the database with the public key; they are not in the repository), comparisons with a fixed ID (`person_id === 9`) or new dependencies.
- **View counts (051, temporary):** `count_view()` is the only write available with the public key. It adds one to `view_counts` (day, club and view, with no data about who opened it), only for known clubs and views, up to 500 per view and day, and until 2027-01-21 05:00 UTC. Anyone could inflate the count, so it is only a guide. Only the administrator reads the table, and the backups leave it out. [Query](../supabase/README.md#conteo-de-vistas-temporal)
- **Third-party data:** test fixtures are anonymized (`scripts/anonymize.ts`).

## 5. Dashboard (`dashboard/`)

```mermaid
flowchart LR
  I["index.html"] --> A["app.js<br/>state, tabs and SVG/HTML charts"]
  A --> P["api.js<br/>fetch to PostgREST"]
  A --> CA["calc.js<br/>metrics without UI"]
  A --> UN["uncertainty.js<br/>order checks in a Web Worker"]
  UN --> UW["uncertainty-worker.js"]
  UW --> CA
  A --> RF["refresh-data.js<br/>reads for a reload"]
  RF --> P
  P --> C["cache.js<br/>read cache"]
  A --> NM["new-matches.js<br/>detection of new matches"]
  A --> N["navigation.js<br/>views and sections"]
  A --> T["topbar.js<br/>panels and search"]
  T --> N
  A --> MM["missing-matches.js<br/>possible missing matches"]
  A --> CH["changelog.js<br/>versions"]
  A -.-> V["views/matches.js<br/>Matches view"]
  A -.-> TP["views/team-plan.js<br/>Team plan"]
  A --> R["views/summary.js<br/>club summary and comparison with EA"]
  A --> UI["ui.js<br/>drawing helpers"]
  V --> UI
  V --> P
  P --> CF["config.js<br/>URL and publishable key"]
```

- **Initial load:** `index.html` preloads (`modulepreload`) every module that `app.js` imports statically; `test/initial-load.test.mjs` keeps the list in step. The first screen does not need `views/matches.js` or `views/team-plan.js` (dotted lines). They are requested when their section opens, or in the background once the first load ends, so a tab left open during a deployment does not mix versions. If one fails to load, the section says so and offers a retry.
- **Navigation:** `navigation.js` defines the five areas (`AREAS`) and coordinates the side menu, the mobile bottom bar, the views in each area and their sections. `state.view` is still the view and is saved in `?view=`. `topbar.js` manages the club, filter and alert panels and the direct search of views and sections. The header shows the division and the last five results in windows wider than 1100 px. Up to that width, the panel shows the division and the streak. The club list updates the selection from `state.clubId`, which also identifies the alerts already read. The panel reuses the matches from the header and calculates the weekly rating change with the daily captures in `calc.js`. Avisos (Alerts) shows the summary of the comparison with EA next to its alerts.
- **Formula review:** it lives outside the dashboard, in `tools/evaluate-formula/`. `topics.mjs` defines the topics and the review interval, `signals.mjs` measures what relates to results, and `measure.mjs` prints the full report.
- **Suspicious matches:** `missing-matches.js` records investigated discrepancies with the probable rival, interval and score deduced from EA's cumulative totals. During verification, a case is hidden if a saved match already matches its club, rival, type, score and interval. The query does not depend on the ranking filters.
- **State:** a `state` object. Each filter change calls `refresh()`. `loadRefreshData()` first loads the division context and resolves the cutoff for «Últimos N» (Last N). It then requests the ranking, records, indices, timeline and rival performances in parallel. `app.js` applies the data and draws the active view. `requestId` discards old responses.
- **Automatic refresh (0.80.0):** every minute, `checkNewMatches` requests the club's latest **saved** match without cache (`getLatestMatch`, by `first_collected_at`, one row with `player_match_stats` embedded). The decision lives in `new-matches.js` (no DOM, tested in `test/new-matches.test.mjs`): there is something new if the match is later than the reference **and** already has player statistics (the collector saves the match first and then all its statistics in a single request). It then clears the read cache and calls `refresh()`. If a `<dialog>` is open or something is loading, it only shows the `#new-matches` notice. While the tab is hidden it does not query, and it checks on `visibilitychange`. The reference (`nextKnown`) only advances when the active view finished loading correctly, on a club's first load or after a refresh that cleared the cache. A network error keeps it, and if it is missing (the query failed on load), the first successful check reloads silently. It uses saved matches instead of the date played, to detect an old match saved late, and not the collector runs, to avoid reloading on captures without new matches. `?simular=1` fakes a new match every two checks (every 10 s) to test it without touching the database.
- **Ranking columns:** `RANKING_COLUMNS` (`metrics.js`, no DOM, also used by the bot) defines each metric with:
  - `kind`: `base`, `abs` (total) or `rate` (proportion);
  - `exp`: experimental;
  - `important`: visible by default;
  - `better`: `high`, `low` or `null`.

  The "Datos" (Data) menu filters on that and lets users add others. Metrics added by hand are saved in `localStorage`.
- **Calculated in the browser** with the timeline (`getRatingsTimeline`):
  - positions by minutes;
  - per-90-minute values of experimental data;
  - team average;
  - Compañeros (Teammates);
  - results by week.
- **Partial data:** `coverage()` measures in how many matches a value exists. Below 50% the column is not shown; if it is missing in some, it carries the "Parcial" (Partial) label.
- **Charts:** our own SVG or HTML, without libraries. They use one color per series; for two series, the blue and orange pair validated for color blindness (`--pa`, `--pb`). They always include text or a legend in addition to color.
- **Suggested lineup:** `lineupData` calculates with the filtered timeline. The team chooses the formation and the browser remembers the choice per club. The Pro Clubs HQ catalog is still to be confirmed against the game. Each profile has starting weights by responsibility. EXT (winger) prioritizes crosses, creation and beating rivals. DC (striker), finishing, shot quality and attacking aerial play. MC (central midfielder), progression, creation and passing. MCD (defensive midfielder), ball recovery, tackle success and positioning. MCO\* (attacking midfielder), creation and arrival in the box. VOL\* (wide midfielder), crosses, beating rivals wide and ball recovery. To decide who plays wide, volume and accuracy of crosses and beating rivals wide are compared. The assignment reserves the wing for someone else or for the AI if the player is clearly below the reference in completed crosses and rivals beaten. CAR\* (wing-back), crosses, beating rivals wide and defensive cover. Wing-backs in formations with three centre-backs are evaluated with defensive performances and stay advanced in the drawing. DFC\* (centre-back), tackles, interceptions and defensive aerial play. LAT\* (full-back), tackles, ball recovery and crosses. POR (goalkeeper), save efficiency, goals conceded and distribution. All of them count positioning\* and losses per opportunity\* (losses ÷ (attempted passes + carries\*); the dashboard uses that name to avoid confusion with losses per touch\* in Mejor jugador (Best player) and Con el balón (On the ball), which divide by completed passes + carries\*). The experimental mark does not change the weight. Using attempts prevents a failed pass from reducing the denominator of losses while also lowering pass accuracy. Carries and passes can happen in the same possession; the rate estimates exposure and is compared within each line.
  - Rates are calculated with observed exposures. A match without the value adds nothing to the numerator or the denominator. Rates are pulled towards the line average when there are few attempts (a parameter specific to each metric) or few minutes (equivalent to three full matches). The reference gives gradually more weight to teammates with more matches observed for the metric. Each metric's index has a minimum dispersion and a cap of ±2. For volume of shots, crosses, tackles, passes and saves, the positive contribution is moderated by the corresponding efficiency. Correlated metrics have contained base weights, and their redundancy is reviewed periodically.
  - To choose the line, the calculation combines the adjusted rating (55% of the index difference, capped and moderated by matches), the margin of error, the context of results pulled towards zero with the equivalent of 15 matches, and up to 24 points from the profile of the best-fitting role. The latter is moderated by matches and reference teammates. The assignment subtracts up to 16 points according to the difference between the support for the proposed line and for the one that person has played most. Support is calculated as matches ÷ (matches + 8). The slots come from the formation. After the main assignment, forwards without a slot can take free attacking midfield, wide midfield or central midfield roles, in that order and with low confidence. If the forward is still left out, the assignment can move a midfielder to a free place and use their slot. It can also swap the slot of a relocated forward with an attacking midfielder. Each move requires a similar fit, keeps the evidence for playing wide and respects manual choices. To assign roles within the line, each available profile is compared with the best alternative, and the main tasks take priority when the difference is small. The positions suggested by the archetype add a smaller contribution that decreases as matches accumulate. The reference is the [Clublytics transcript](https://clublytics.online/guides/best-playstyles-in-pro-clubs-fc-26), pending direct verification. The wing-back is a dashboard equivalence for archetypes suggested as both full-back and wide midfielder. In Automático (Automatic), Creador (Creator) and Reciclador (Recycler) can now break ties as confirmed archetypes if they are the most used in the player's line. Manually choosing an outfield archetype limits the compatible roles. Single-slot roles (defensive midfielder, striker, attacking midfielder) have no priority: only the fit decides. With fewer than three matches, that line is not suggested. For a player without peers, the profile is neutral. The line reference uses the union of metrics from all its profiles.
  - Weights are recalculated in the browser with complete matches of 45+ minutes and known controls (humans on both sides and rival rating). Goal margin is tested with a player fixed effect and errors clustered by match. Each test requires 40 matches, two players with six matches each and, for rates, five attempts per performance. Extremes are trimmed to 2.5–97.5%, and the sign must match in both chronological halves. The conservative threshold increases with the number of tests. Metrics that were already used keep their historical threshold, and the added ones use the larger total. The multiplier starts at 1, changes gradually once the threshold is exceeded and stays between 0.8 and 1.2. An inverse association reduces the weight and raises a notice without reversing the direction. Goals, assists and rates that include the score keep their base weight.
  - Clustered errors cover dependence within the match, and the time split reduces sensitivity to one stretch. Both halves share players. Scoreline, lineup, time, repeated rivals and correlated metrics can still explain the association. The periodic review also tests human rival performances at match level, within the limits of the public views. The read cache is kept, and the lineup calculation is reused while the same timeline is used.
- **Plan de equipo\* (Team plan):** `team-plan.js` calculates without DOM and `views/team-plan.js` draws. `defensivePlan` starts from `LINE_BASE`, and only the formation moves the height. `facilityPlan` chooses the most valuable combination within the budget, with one level per facility. The catalog (`facilities.js`) comes from Pro Clubs HQ, not EA. The switch is off by default and does not affect the Best player formula or the suggested lineup.
- **Results by group:** `lineupResults`, `findCombosData` and `playerContributionData` calculate historical results for Alineación sugerida (Suggested lineup), Compañeros (Teammates) and Su aporte (Their contribution). `outcomeOverExpected` uses the rival rating adjustment from `lineupContext` and counts each match only once.
- **Cache:** `cache.js` reuses and groups identical reads. `pages.yml` replaces `__V__` with the commit on each publication, to avoid mixing old and new files.
- **Versions:** semantic versioning (`0.y.z` in beta; see `CONTRIBUTING.md`). When publishing a visible change, add an entry at the top of `changelog.js`, with the date in Colombia, and the `vX.Y.Z` git tag.

## 6. GitHub Actions workflows

| Workflow | When | What it does |
|---|---|---|
| `collect.yml` | Triggered from Supabase every 5 min; fallback cron | Runs the collector (`produccion` environment), fails once if EA returns a full list and no match links to the saved ones (`WINDOW_GAP`), alerts Discord on repeated failures and keeps the cron active. Each run appears as a *deployment* of the environment. |
| `pages.yml` | Push to `main` if `dashboard/` or the workflow itself changes; manual trigger | Publishes `dashboard/` to GitHub Pages. |
| `ci.yml` | Push to `main` and on every *pull request* (PR) | Checks of code, version, metrics catalog and documentation; quality, types, dependency audit and tests of the collector, database, integration, restore, scripts and dashboard, including Chromium. |
| `codeql.yml` | Push to `main`, PRs and every Monday | Analyzes the repository's JavaScript and TypeScript. |
| `formula-review.yml` | Daily and manual trigger | Opens an issue when a club accumulates 15 matches since its last review. Measures each published formula change, posts the result in the open issue and mentions the owner when there is a new alert. |
| `linked-issue.yml` | When a PR is opened, edited, reopened, updated or marked ready | Checks that the PR closes an open issue in the repository. Dependabot is exempt. |
| `backup.yml` | Sundays, Wednesdays and Fridays; manual trigger | Exports and checks the keys (makes up to three attempts and fails if they do not match), compresses, encrypts and publishes to the `backups` branch (`produccion` environment). Each backup opens only with the passphrase it was encrypted with: if `BACKUP_PASSPHRASE` changes, earlier backups need the old one. |
| `restore-drill.yml` | After each backup and manual trigger | Opens the latest backup, restores it in a disposable Postgres with the migrations from `main`, and fails if any row changes, if the data does not match EA's JSON or if the database does not accept new data. It does not connect to Supabase. The decrypted data stays on the runner and is deleted. |
| `integrity.yml` | Every day | Compares each stored value with EA's raw JSON (030); fails and sends an email if anything does not match. |
| `release.yml` | Each `vX.Y.Z` tag | Publishes the GitHub *Release* with that version's notes (from `changelog.js`); *pre-release* while the version starts with 0. |
| `fingerprints.yml` | Every day | Publishes SHA-256 fingerprints of the original, the content and the profile (032 and 037) to the `huellas` branch. Checks the continuity of the published fingerprints. [Methods and discrepancies](fingerprints.md#cómo-se-comparan-workflow-fingerprintsyml-y-npm-run-auditar) |
| `ea-drift.yml` | Mondays | Compares EA's real responses with the SDK contracts, to detect API changes. |

## 7. Tests and local development

At the root, install the tools with `npm ci --ignore-scripts`. CI uses Node.js 22.

| From the root | What it checks |
|---|---|
| `npm run lint`, `npm run format:check`, `npm run typecheck` | ESLint rules, Prettier formatting and types of the dashboard JavaScript. |
| `npm run test:dashboard` | Calculations, cache, reload and detection of new matches with test data. |
| `npm run test:bot` | Bot answers, its agent and its WhatsApp connection ([bot/README.md](../bot/README.md)), with made-up data and messages. |
| `npm run test:scripts` | Review and fingerprint scripts. |
| `npm run test:ui` | Navigation in Chromium with Playwright. Browser installation is covered in [CONTRIBUTING.md](../CONTRIBUTING.md#browser-tests). |
| `node .github/scripts/check-metrics.mjs` | Correspondence between the metric lists in the code and the catalog. |
| `bash supabase/tests/run_tests.sh` | Applies the migrations and tests the schema and functions in a disposable Postgres 17 with Docker. |

In `collector/`, install with `npm ci`. `npm run typecheck` checks the types. `npm test` uses doubles for EA and the database, and `npm run test:coverage` enforces the CI coverage minimums. `npm run test:integration` tests the collector and the backup restore through PostgREST and Postgres in Docker.

**Local dashboard:** `python3 -m http.server 8778 -d dashboard`, then open http://127.0.0.1:8778/. It uses the public key built into `config.js` to read the real database.

**Migrations:** they are in `supabase/migrations/`, numbered from 001. The procedure for deploying and verifying the schema is in [CONTRIBUTING.md](../CONTRIBUTING.md#database).

How to contribute (branches, PRs, project rules): [CONTRIBUTING.md](../CONTRIBUTING.md).

### Periodic comparison of Best player

The dashboard, the history and the resampling use MI-100 in computeBest. Each position accumulates the expected value of each metric weighted by its denominator (seconds or attempts). roleIndex uses half of the historical value and half of the match value when both are usable, with the same adjustments for the player's own numerators and the reference ones. The rating keeps the historical reference and the factor for the team's number of human players, calculated with EA's rating. Inverse metrics apply 2 × reference / (reference + own), with 1 for two zeros and limits of 0.25 to 2.5 before moderating by confidence. Minutes without teammates in the position are compared with the rivals recorded in it up to the day of the last match of the calculation (`rivalIndex`, with `rival_daily_totals`), brought to the team's level using how the other teammates perform against rivals in the other outfield positions. `BEST_RIVAL_TRUST` of the difference counts. Each metric needs `BEST_RIVAL_MIN_ROWS` appearances and, for percentages, as many attempts. Without them, and in goal, those minutes are left out up to `BEST_UNPAIRED_FREE` times the comparable ones, and the rest are worth 100. The MVP and the split between attack and defense always use that margin.

The adjustment for teammates' passing is estimated in `bestSupply` once per call to `bestIndices`, over the whole timeline received, before filtering by position. It uses performances of 45 minutes or more with a rating in complete matches. For each performance, it takes the sum of `passes_made` divided by the sum of `pass_attempts` of the other humans in the match with seconds played. All of them must have both official values, and the total attempts must be positive.

Within each position, accuracy is centered and divided by its population standard deviation to obtain `S`. If the deviation is zero, `S` is zero. With at least 30 valid rows, 20 matches and two people with 8 rows each, `olsFE` estimates the slope of the rating on `S` with a person fixed effect. The slope is limited to the range from 0 to 0.5 and is taken as zero if an estimate is missing. The adjustment subtracts slope × `S`, limited to ±0.5. It is added to the player's own rating before dividing by the factor for the number of human players and applying the difficulty. The average by position, the subtraction of the player's own matches when building the reference, and the factors use the original rating. Resampling re-estimates the adjustment in each sample.

The review tool can add a second metric to accuracy. In that case, `S` averages the two standardized values over the rows with both metrics.

The ranking, the evolution and the history use the same score conversion. `BEST_NOTE_PER_SD` multiplies the base of 15 by `BEST_NOTE_STRETCH` before limiting each score to 0–100. The local tool uses `legacy` to rebuild 0.90.0 with the current scale. The `formula1033` option uses the 0.103.3 scale. Both modes omit the adjustment for teammates' passing. For the review, the two scales are crossed with and without this adjustment on the same matches. Historical simulations run outside the public ranking.
