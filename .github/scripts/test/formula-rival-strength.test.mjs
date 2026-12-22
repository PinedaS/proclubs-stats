import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeReview, reviewRivalStrength } from '../../../tools/evaluar-formula/revision.mjs';

test('ambos modelos usan los mismos partidos con el nivel de la última foto propia al menos 30 minutos antes', () => {
  const club = { club_id: 1, name: 'Club de prueba' };
  const base = Date.parse('2026-10-01T12:00:00Z');
  const at = (index, minutes = 0) => new Date(base + (index * 1440 + minutes) * 60_000).toISOString();
  const level = (index) => (index < 17 ? 1400 : 1700);
  const matches = Array.from({ length: 33 }, (_, index) => {
    const gap = [-150, 0, 150][index % 3];
    return {
      club_id: club.club_id,
      match_id: String(index + 1),
      played_at: at(index),
      match_type: 'leagueMatch',
      winner_by_dnf: false,
      club_skill_rating: 1900,
      opponent_skill_rating: level(index) + gap,
      goals_for: gap < 0 ? 4 : gap > 0 ? 0 : 2,
      goals_against: 2,
      outcome: gap < 0 ? 'win' : gap > 0 ? 'loss' : 'draw',
    };
  });
  const snap = (index, minutes, skill_rating, club_id = club.club_id) => ({ club_id, skill_rating, captured_at: at(index, minutes) });
  const clubSnapshots = matches.slice(1).flatMap((_, i) => {
    const index = i + 1;
    return [snap(index, 5, 2000), snap(index, -29, 1850), snap(index, -31, 1300), snap(index, -30, level(index)), snap(index, -30, null), snap(index, -30, 2100, 2)];
  });
  const pms = matches.map((match) => ({ ...match, person_id: 1, position: 'forward', seconds_played: 5400, incomplete: false, rating: 7 }));
  const [report] = analyzeReview({ clubs: [club], matches, pms, clubSnapshots }).clubs;
  const expectedMatches = matches.slice(1).map((match, i) => ({
    ...match,
    club_skill_rating: level(i + 1),
    complete: true,
    points: { win: 3, draw: 1, loss: 0 }[match.outcome],
  }));

  assert.deepEqual(report.rivalStrength, reviewRivalStrength(expectedMatches));
  assert.equal(report.rivalStrength.goals.level.n, 32);
  assert.equal(report.rivalStrength.goals.gap.n, 32);
  assert.equal(report.rivalStrength.goals.change.n, 2);
  const withoutSnapshots = analyzeReview({ clubs: [club], matches, pms }).clubs[0];
  assert.equal(withoutSnapshots.rivalStrength.goals.level.n, 0);
  assert.deepEqual(report.matrix, withoutSnapshots.matrix);
});
