import test from 'node:test';
import assert from 'node:assert/strict';
import { readFilterLink, withFilters } from '../links.js';

const PAGE = 'https://example.test/?club=7&view=best';
const types = ['leagueMatch', 'playoffMatch', 'friendlyMatch'];
const none = { types, seasonNo: null, from: '', to: '', lastN: null, minMatches: 1, excludeIncomplete: false };
const query = (href) => new URL(href).search;

test('los filtros que se escriben son los que se leen', () => {
  for (const change of [
    {},
    { types: ['leagueMatch', 'friendlyMatch'] },
    { types: [] },
    { seasonNo: 3, lastN: 8 },
    { from: '2026-12-01', to: '2026-12-20' },
    { minMatches: 12, excludeIncomplete: true },
  ]) {
    const filters = { ...none, ...change };
    assert.deepEqual(readFilterLink(query(withFilters(PAGE, filters))), filters);
  }
});

test('sin filtros la dirección queda limpia y conserva lo demás', () => {
  const filtered = withFilters(PAGE + '#x', { ...none, types: [], seasonNo: 2, lastN: 5, minMatches: 3, excludeIncomplete: true });
  assert.equal(withFilters(filtered, none), PAGE + '#x');
});

test('lo que no se reconoce queda en su valor inicial', () => {
  assert.deepEqual(readFilterLink('?tipos=otro&temporada=x&desde=2026-02-31&hasta=ayer&ultimos=101&minimo=0&abandonos=si'), none);
  assert.deepEqual(readFilterLink('?tipos=liga,otro').types, ['leagueMatch']);
  // La temporada ya es un rango de fechas.
  assert.deepEqual(readFilterLink('?temporada=3&desde=2026-12-01'), { ...none, seasonNo: 3 });
});
