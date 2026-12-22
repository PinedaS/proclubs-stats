**English** | [Español](README.es.md)

# Pro Clubs Stats · EA SPORTS FC

Match and overall statistics for the clubs we follow in EA SPORTS FC Pro Clubs. Data is collected automatically from EA's public website and displayed in a dashboard for the whole team.

**Dashboard** https://pinedas.github.io/proclubs-stats/

```mermaid
flowchart LR
  EA["EA public API"] --> C["Collector<br/>GitHub Actions, every 5 min"] --> DB[("Supabase<br/>Postgres")] --> W["Dashboard<br/>GitHub Pages"]
```

- **100% automatic.** Nobody enters data by hand, and collection runs independently of anyone's PC.
- **No cost.** GitHub Free (public repository), Supabase Free, and GitHub Pages.
- **Complete captures.** We keep the JSON for every saved match. EA provides only the last ten matches of each type per request.

## Documentation

The README, the contributing guide and the architecture are available in English and Spanish. The other documents and the dashboard are in Spanish.

| For | Document |
|---|---|
| The team, to learn what each tab shows and how to read it | [User guide](docs/user-guide.md) |
| Contributors, to learn how to work, test, and open a pull request | [Contributing](CONTRIBUTING.md) |
| Independently checking the dashboard data against EA | [Data audit](docs/data-audit.md) |
| Development, including architecture, the data model, security, and diagrams | [Architecture](docs/architecture.md) |
| Which data EA provides and which of it we use | [EA data](docs/ea-data.md) |
| How each dashboard metric is calculated and verified | [Metrics](docs/metrics.md) |
| Switching clubs or games (FC 28) | [Club or game change](docs/season-change.md) |
| Current rules, decisions, and pending work | [CLAUDE.md](CLAUDE.md) |
| History of decisions and measurements | [Decision log](docs/decision-log.md) |

## Structure

```
collector/   Collector in Node.js 22 + TypeScript (proclubs-sdk)
supabase/    SQL migrations and schema tests
dashboard/   Static website (HTML, CSS and JS without dependencies)
bot/         Chat bot under test: console and WhatsApp group
docs/        Documentation
.github/     Workflows: collector, dashboard, CI, backups and detection of EA changes
```

## Tasks, bugs, and ideas

Open work is on the [public board](https://github.com/users/PinedaS/projects/1). To report a bug or suggest an idea, [open an issue](https://github.com/PinedaS/proclubs-stats/issues/new/choose) using the template. A GitHub account is enough.

## Auditing the data

Anyone can check that the dashboard shows what EA sent, without keys or help from the repository owner. Compare it with EA's website, use the "Verificar los datos" (Verify the data) panel, or run `npm run auditar` in `collector/`. The script fetches matches directly from EA and checks the published [fingerprints](https://github.com/PinedaS/proclubs-stats/tree/huellas) for each match. See the [data audit guide](docs/data-audit.md).

## Contributing

Changes reach `main` through a pull request after continuous integration (CI) passes and the repository owner approves. GitHub Pages publishes the dashboard when a change to `dashboard/` or `pages.yml` reaches `main`. Development requires no keys. See [Contributing](CONTRIBUTING.md).

This is not an official EA product. It uses the public endpoints used by the Pro Clubs website.
