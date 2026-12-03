import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { classifyCapture, initialWatch, isSeasonOverdue, isSeasonReset, nextWatch, type SeasonCapture, type SeasonContext } from '../src/seasons.ts';

const at = '2026-12-03T06:50:00Z';
const c = (games: number | null, points: number | null) => ({ captured_at: at, season_games: games, season_points: points });

describe('temporadas: reinicio de EA', () => {
  test('bajan partidos y puntos: temporada nueva', () => {
    assert.equal(isSeasonReset(c(30, 50), c(0, 0)), true);
    assert.equal(isSeasonReset(c(30, 50), c(2, 3)), true, 'ya jugaron 2 partidos de la nueva antes de la captura');
  });
  test('sube o se mantiene: misma temporada', () => {
    assert.equal(isSeasonReset(c(12, 12), c(13, 15)), false);
    assert.equal(isSeasonReset(c(12, 12), c(12, 12)), false);
  });
  test('bajan los partidos pero suben los puntos: dato raro, no se toma como reinicio', () => {
    assert.equal(isSeasonReset(c(12, 12), c(5, 20)), false);
  });
  test('sin foto anterior o sin dato: no hay reinicio', () => {
    assert.equal(isSeasonReset(null, c(0, 0)), false);
    assert.equal(isSeasonReset(c(null, null), c(0, 0)), false);
    assert.equal(isSeasonReset(c(12, 12), c(null, null)), false);
  });
  test('si no hay puntos, basta con que bajen los partidos', () => {
    assert.equal(isSeasonReset(c(12, null), c(1, null)), true);
  });
  test('EA devuelve datos viejos (caso real del 26-nov-2026): no es reinicio', () => {
    // FC Aston Huila: 32 partidos / 33 pts, y una captura trajo los del 24-nov (23 / 20).
    assert.equal(isSeasonReset(c(32, 33), c(23, 20)), false);
    // 100 D CILANTRO: 64 / 50 y una captura con datos viejos.
    assert.equal(isSeasonReset(c(64, 50), c(59, 50)), false);
  });
  test('reinicio real con hasta 5 partidos ya jugados de la temporada nueva', () => {
    assert.equal(isSeasonReset(c(64, 50), c(5, 9)), true);
    assert.equal(isSeasonReset(c(64, 50), c(6, 9)), false);
  });
});

describe('temporadas: aviso de fin esperado', () => {
  test('avisa solo después de un día de gracia', () => {
    assert.equal(isSeasonOverdue('2026-12-03T07:00:00Z', new Date('2026-12-04T06:00:00Z')), false);
    assert.equal(isSeasonOverdue('2026-12-03T07:00:00Z', new Date('2026-12-04T08:00:00Z')), true);
    assert.equal(isSeasonOverdue(null, new Date('2030-01-01T00:00:00Z')), false);
  });
});

const base = Date.parse('2026-12-03T06:00:00Z');
const minute = (n: number) => new Date(base + n * 60_000).toISOString();
const snapshot = (n: number, season_games: number | null = null, games_played = 105): SeasonCapture => ({
  captured_at: minute(n), hasOverall: true, hasSeasonRow: season_games != null,
  season_games, season_points: season_games == null ? null : 3, games_played,
});
const initial = () => initialWatch(minute(0), { ...snapshot(0, 32, 104), season_points: 33 });
const witness = (clubId: string) => ({ clubId, seasonGames: 1, leagueGames: 1 });
const ctx = (extra: Partial<SeasonContext> = {}): SeasonContext => ({
  expectedEndAt: minute(0), ownLeagueMatches: [], witnesses: [], ...extra,
});
const steps = (minutes: number[], context = ctx()) => {
  let decision = nextWatch(initial(), snapshot(minutes[0]!), context);
  for (const n of minutes.slice(1)) decision = nextWatch(decision.watch, snapshot(n), context);
  return decision;
};

describe('seguimiento de temporada', () => {
  test('vacío suelto: la fila anterior reaparece con el mismo contador o uno mayor', () => {
    const missing = steps([15]).watch;
    assert.equal(missing.status, 'posible_transicion');
    assert.equal(missing.last_valid_games, 32);
    for (const games of [32, 33]) {
      const result = nextWatch(missing, snapshot(30, games), ctx());
      assert.equal(result.advance, undefined);
      assert.equal(result.watch.status, 'activa');
      assert.equal(result.watch.missing_count, 0);
      assert.equal(result.watch.missing_since, null);
      assert.equal(result.watch.last_valid_games, games);
    }
  });

  test('requiere tres capturas seguidas y una hora desde la primera', () => {
    const context = ctx({ witnesses: [witness('1')] });
    assert.equal(steps([15, 30, 45], context).advance, undefined);
    assert.equal(steps([15, 75], context).advance, undefined);
    const duplicate = steps([15, 75, 75], context);
    assert.equal(duplicate.watch.missing_count, 2);
    assert.equal(duplicate.advance, undefined);
    const result = steps([15, 45, 75], context);
    assert.equal(result.watch.status, 'reinicio_confirmado');
    assert.equal(result.watch.last_valid_at, null);
    assert.equal(result.advance?.estimated, true);
    assert.equal(result.advance?.startedAt, minute(15));
    assert.deepEqual(result.advance?.evidence.intervalo, { desde: minute(0), hasta: minute(15) });
    assert.equal(nextWatch(result.watch, snapshot(90), context).watch.status, 'reinicio_confirmado');
  });

  test('espera sin testigos y exige tres distintos fuera de la ventana o sin calendario', () => {
    assert.equal(steps([15, 45, 75]).advance, undefined);
    const remote = ctx({ expectedEndAt: minute(-3000), witnesses: [witness('1')] });
    assert.equal(steps([15, 45, 75], remote).advance, undefined);
    assert.equal(steps([15, 45, 75], { ...remote, witnesses: [witness('1'), witness('1'), witness('2')] }).advance, undefined);
    const witnesses = [witness('1'), witness('2'), witness('3')];
    for (const expectedEndAt of [null, remote.expectedEndAt]) {
      assert.equal(steps([15, 45, 75], { ...remote, expectedEndAt, witnesses }).advance?.evidence.clubes_testigo, 3);
    }
    assert.equal(steps([15, 45, 75], ctx({ witnesses: [{ clubId: '1', seasonGames: 4, leagueGames: 1 }] })).advance, undefined);
  });

  test('los totales generales deben existir y no pueden bajar', () => {
    const pending = steps([15, 45]).watch;
    const context = ctx({ witnesses: [witness('1')], ownLeagueMatches: [minute(35)] });
    assert.equal(nextWatch(pending, snapshot(75, 1, 103), context).advance, undefined);
    assert.equal(nextWatch(pending, { ...snapshot(75, 1), games_played: null }, context).advance, undefined);
    assert.equal(nextWatch({ ...pending, last_valid_total_games: null }, snapshot(75, 1), context).advance, undefined);
    const stale = nextWatch(initial(), snapshot(75, 33, 103), context);
    assert.equal(stale.watch.last_valid_total_games, 104);
  });

  test('26-nov: una foto vieja de 23 partidos después de 32 no abre temporada', () => {
    const pending = nextWatch(initial(), { ...snapshot(15, 23), season_points: 20 }, ctx());
    assert.equal(pending.advance, undefined);
    assert.equal(pending.watch.last_valid_games, 32);
    assert.equal(nextWatch(pending.watch, snapshot(30, 32), ctx()).watch.status, 'activa');
  });

  test('reaparece con 2 partidos de liga después de una hora', () => {
    const result = nextWatch(steps([10]).watch, snapshot(60, 2, 106), ctx({ ownLeagueMatches: [minute(20), minute(40)] }));
    assert.equal(result.advance?.startedAt, minute(10));
    assert.equal(result.advance?.prevGames, 32);
    assert.equal(result.advance?.prevPoints, 33);
    assert.equal(result.watch.last_valid_games, 2);
  });

  test('reaparece con 8 partidos tras 10 horas de caída, solo si se capturaron suficientes', () => {
    const unavailable = { ...snapshot(15), hasOverall: false };
    const lost = nextWatch(initial(), unavailable, ctx()).watch;
    const matches = [30, 60, 90, 120, 150, 180, 210, 240].map(minute);
    const result = nextWatch(lost, snapshot(615, 8, 112), ctx({ ownLeagueMatches: matches }));
    assert.equal(result.advance?.startedAt, minute(30));
    assert.equal(result.watch.last_valid_games, 8);
    assert.equal(nextWatch(lost, snapshot(615, 8, 112), ctx({ ownLeagueMatches: matches.slice(0, 3) })).advance, undefined);
  });

  test('ajusta el inicio al partido propio que cuadra con el contador de la temporada nueva', () => {
    const result = nextWatch(steps([30]).watch, snapshot(60, 2), ctx({ ownLeagueMatches: [minute(5), minute(15), minute(45)] }));
    assert.equal(result.advance?.startedAt, minute(15));
    assert.equal(result.advance?.estimated, false);
    assert.equal(result.advance?.evidence.partidos_liga_propios, 3);
  });

  test('evidencia ambigua: espera si ningún corte cuadra o faltan contadores con partidos dentro del intervalo', () => {
    const watch = steps([30]).watch;
    const first = nextWatch(watch, snapshot(75, 1), ctx({ ownLeagueMatches: [minute(20), minute(45), minute(60)] }));
    assert.equal(first.advance, undefined);
    assert.equal(first.ambiguous, true);
    const second = steps([15, 45, 75], ctx({ ownLeagueMatches: [minute(10)], witnesses: [witness('1')] }));
    assert.equal(second.advance, undefined);
    assert.equal(second.ambiguous, true);
    const tied = nextWatch(watch, snapshot(75, 1), ctx({ ownLeagueMatches: [minute(20), minute(20)] }));
    assert.equal(tied.advance, undefined);
    assert.equal(tied.ambiguous, true);
  });

  test('EA no disponible interrumpe la persistencia y conserva la última captura válida', () => {
    const context = ctx({ witnesses: [witness('1')] });
    const before = steps([15, 45], context).watch;
    assert.equal(classifyCapture(before, snapshot(60, 33)), 'activa');
    const failed = { ...snapshot(60, 1), hasOverall: false };
    assert.equal(classifyCapture(before, failed), 'ea_no_disponible');
    const lost = nextWatch(before, failed, context).watch;
    assert.equal(lost.last_valid_at, minute(0));
    assert.equal(lost.missing_count, 0);
    assert.equal(lost.unavailable_since, minute(60));
    assert.equal(nextWatch(lost, { ...failed, captured_at: minute(65) }, context).watch.unavailable_since, minute(60));
    const result = nextWatch(lost, snapshot(75), context);
    assert.equal(result.watch.missing_since, minute(75));
    assert.equal(result.watch.missing_count, 1);
    assert.equal(result.advance, undefined);
    assert.deepEqual(nextWatch(lost, snapshot(30), context).watch, lost);
    assert.equal(nextWatch(initialWatch(minute(60), null), snapshot(60), context).watch.status, 'activa');
  });
});
