import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('la revisión usa humanos rivales comparables y los mantiene fuera de los pesos del club', () => {
  const folder = mkdtempSync(join(tmpdir(), 'pcs-lineup-review-'));
  try {
    const club = { club_id: 1, match_type: 'leagueMatch' };
    const match = (id, day, dnf = false) => ({
      ...club,
      match_id: id,
      played_at: `2026-10-${day}T00:00:00Z`,
      winner_by_dnf: dnf,
      goals_for: 2,
      goals_against: 1,
      opponent_humans: 2,
      opponent_skill_rating: 500,
    });
    const matches = [match(1, '01'), match(2, '02'), match(3, '03', true), match(4, '04'), match(5, '04')];
    const row = { ...club, position: 'forward', seconds_played: 5400, pass_attempts: 20, passes_made: 15, carries_exp: 5, possession_lost_exp: 5, shots: 2 };
    const pms = matches.map(({ match_id }) => ({ ...row, match_id, person_id: 1, team_size: 3 }));
    const opp = [
      { ...row, played_at: '2026-09-30T19:00:00-05:00', pass_attempts: 45, carries_exp: 5 },
      { ...row, played_at: matches[1].played_at, seconds_played: 2699 },
      { ...row, played_at: matches[2].played_at },
      { ...row, played_at: matches[3].played_at },
      { ...row, played_at: matches[0].played_at, match_type: 'friendlyMatch' },
    ];
    const script = fileURLToPath(new URL('../../tools/evaluar-formula/alineacion.mjs', import.meta.url));
    const run = (rivals) => {
      writeFileSync(join(folder, 'r50.json'), JSON.stringify({ matches, pms, opp: rivals }));
      return execFileSync(process.execPath, [script, folder], { encoding: 'utf8' });
    };
    const report = run(opp);
    assert.match(report, /4 actuaciones propias y 1 rivales elegibles/);
    assert.match(report, /Balones perdidos por toque\*: válidas 4\/4 vs 1\/1; 1 partidos comparables, medianas 0\.2 \/ 0\.1/);
    assert.match(report, /Fuera de posición\*: válidas 0\/4 vs 0\/1; 0 partidos comparables/);
    const lowExposure = run([{ ...opp[0], pass_attempts: 1, carries_exp: 2 }]);
    assert.match(lowExposure, /Balones perdidos por toque\*: válidas 4\/4 vs 1\/1; 0 partidos comparables/);
    assert.deepEqual(report.match(/^Club .*$/gm), lowExposure.match(/^Club .*$/gm));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
