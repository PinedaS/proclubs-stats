import assert from 'node:assert/strict';
import test from 'node:test';
import { hasMatchingMatch, missingMatchIncidents } from '../missing-matches.js';

test('los encuentros investigados solo aparecen para el club de la incidencia', () => {
  assert.equal(missingMatchIncidents(2171706).length, 2);
  assert.deepEqual(missingMatchIncidents(1), []);
  assert.deepEqual(missingMatchIncidents(null), []);
});

test('solo una ficha del mismo rival, tipo, marcador e intervalo resuelve la sospecha', () => {
  const incident = missingMatchIncidents(2171706)[0];
  const saved = {
    match_type: incident.type,
    opponent_club_id: incident.opponentId,
    played_at: new Date(incident.from).toISOString(),
    goals_for: incident.goalsFor,
    goals_against: incident.goalsAgainst,
  };

  assert.equal(hasMatchingMatch(incident, [saved]), true);
  assert.equal(hasMatchingMatch(incident, []), false);
  assert.equal(hasMatchingMatch(incident, [{ ...saved, played_at: new Date(incident.to).toISOString() }]), false);
  assert.equal(hasMatchingMatch(incident, [{ ...saved, opponent_club_id: 1 }]), false);
  assert.equal(hasMatchingMatch(incident, [{ ...saved, match_type: 'friendlyMatch' }]), false);
  assert.equal(hasMatchingMatch(incident, [{ ...saved, goals_against: saved.goals_against + 1 }]), false);
});
