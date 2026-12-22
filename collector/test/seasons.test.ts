import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { classifyCapture, initialWatch, isSeasonOverdue, nextWatch, type SeasonCapture, type SeasonContext } from '../src/seasons.ts';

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

  test('un contador en 0 aislado no abre temporada y la siguiente captura válida lo descarta', () => {
    const zero = nextWatch(initial(), snapshot(15, 0, 104), ctx());
    assert.equal(zero.advance, undefined);
    assert.equal(zero.watch.status, 'posible_transicion');
    assert.equal(zero.watch.last_valid_games, 32);
    const back = nextWatch(zero.watch, snapshot(30, 32, 104), ctx());
    assert.equal(back.watch.status, 'activa');
    assert.equal(back.watch.missing_count, 0);
  });

  test('ceros persistentes sin testigos: espera al primer partido y conserva el inicio', () => {
    let watch = initial();
    for (const n of [15, 45, 75, 105]) {
      const decision = nextWatch(watch, snapshot(n, 0, 104), ctx());
      assert.equal(decision.advance, undefined);
      watch = decision.watch;
    }
    const result = nextWatch(watch, snapshot(135, 1), ctx({ ownLeagueMatches: [minute(120)] }));
    assert.equal(result.advance?.startedAt, minute(15));
    assert.equal(result.advance?.estimated, true);
  });

  test('ceros persistentes con testigo: valen si los partidos propios son anteriores al primer 0', () => {
    const run = (match: number) => {
      const context = ctx({ ownLeagueMatches: [minute(match)], witnesses: [witness('1')] });
      let decision = nextWatch(initial(), snapshot(15, 0), context);
      for (const n of [45, 75]) decision = nextWatch(decision.watch, snapshot(n, 0), context);
      return decision;
    };
    assert.equal(run(10).advance?.startedAt, minute(15));
    assert.equal(run(40).advance, undefined, 'el partido posterior al primer 0 contradice el contador');
    assert.equal(run(40).ambiguous, true);
  });

  test('un contador bajo aislado no abre temporada aunque cuadre con los partidos propios', () => {
    const context = ctx({ ownLeagueMatches: [minute(10)] });
    const low = nextWatch(initial(), snapshot(15, 1), context);
    assert.equal(low.advance, undefined);
    assert.equal(nextWatch(low.watch, snapshot(30, 33), context).watch.status, 'activa');
  });

  test('la temporada nueva alcanza el contador de una anterior corta antes de confirmarse', () => {
    let watch = initialWatch(minute(0), { ...snapshot(0, 2, 104), season_points: 3 });
    const matches = [minute(28), minute(58), minute(88)];
    for (const [n, games] of [[30, 1], [45, 1], [60, 2]] as const) {
      const decision = nextWatch(watch, snapshot(n, games, 104 + games), ctx({ ownLeagueMatches: matches }));
      assert.equal(decision.advance, undefined);
      assert.equal(decision.watch.status, 'posible_transicion');
      watch = decision.watch;
    }
    const capture = snapshot(90, 3, 107);
    const context = ctx({ ownLeagueMatches: matches });
    const pending = nextWatch(watch, capture, context);
    assert.equal(pending.advance, undefined);
    assert.equal(pending.watch.status, 'posible_transicion');
    assert.equal(pending.needsWitnesses, true);
    const result = nextWatch(watch, capture, { ...context, witnesses: [witness('1')] });
    assert.equal(result.advance?.startedAt, minute(28));
    assert.equal(result.advance?.prevGames, 2);
    const outside = { ...context, expectedEndAt: null, witnesses: [witness('1'), witness('2')] };
    assert.equal(nextWatch(watch, capture, outside).advance, undefined);
    assert.equal(nextWatch(watch, capture, { ...outside, witnesses: [...outside.witnesses, witness('3')] }).advance?.evidence.clubes_testigo, 3);

    const unclear = nextWatch(pending.watch, snapshot(120, 4, 108), context);
    assert.equal(unclear.watch.status, 'posible_transicion');
    assert.equal(unclear.watch.missing_since, minute(30));
    const continued = nextWatch(unclear.watch, snapshot(150, 5, 109), context);
    assert.equal(continued.watch.status, 'activa');
    assert.equal(continued.watch.last_valid_games, 5);
    assert.equal(continued.watch.missing_count, 0);
    // EA dejó un partido sin contar: no cabe en una temporada nueva, así que sigue la anterior.
    const dip = nextWatch(initialWatch(minute(0), snapshot(0, 20, 104)), snapshot(15, 3, 104), ctx()).watch;
    assert.equal(dip.status, 'posible_transicion');
    assert.equal(nextWatch(dip, snapshot(60, 21, 105), ctx({ ownLeagueMatches: [minute(20), minute(50)] })).watch.status, 'activa');
    // Un fallo pasajero: la temporada anterior sigue y suma el partido jugado mientras tanto.
    const low = nextWatch(initialWatch(minute(0), snapshot(0, 2, 104)), snapshot(15, 0, 104), ctx()).watch;
    assert.equal(nextWatch(low, snapshot(30, 3), ctx({ ownLeagueMatches: [minute(28)] })).watch.status, 'activa');
  });

  test('una captura con el total general viejo o ausente no suma ni interrumpe la persistencia', () => {
    const context = ctx({ ownLeagueMatches: [minute(70)] });
    let watch = initial();
    for (const n of [15, 45]) watch = nextWatch(watch, snapshot(n, 0, 103), context).watch;
    assert.equal(watch.status, 'activa');
    assert.equal(watch.missing_since, null);
    const first = nextWatch(watch, snapshot(75, 1), context);
    assert.equal(first.advance, undefined);
    assert.equal(first.watch.missing_since, minute(75));
    for (const games of [1, 32]) {
      const stale = nextWatch(first.watch, { ...snapshot(90, games), games_played: null }, context).watch;
      assert.equal(stale.status, 'posible_transicion');
      assert.equal(stale.missing_since, minute(75));
      assert.equal(stale.missing_count, 1);
    }
  });

  test('requiere tres capturas válidas y una hora desde la primera', () => {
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
    const result = nextWatch(steps([10, 40]).watch, snapshot(70, 2, 106), ctx({ ownLeagueMatches: [minute(20), minute(40)] }));
    assert.equal(result.advance?.startedAt, minute(10));
    assert.equal(result.advance?.prevGames, 32);
    assert.equal(result.advance?.prevPoints, 33);
    assert.equal(result.watch.last_valid_games, 2);
  });

  test('reaparece con 8 partidos tras 10 horas de caída, solo si se capturaron suficientes', () => {
    const unavailable = { ...snapshot(15), hasOverall: false };
    const lost = nextWatch(initial(), unavailable, ctx()).watch;
    const matches = [30, 60, 90, 120, 150, 180, 210, 240].map(minute);
    const recover = (ownLeagueMatches: string[]) => {
      const context = ctx({ ownLeagueMatches });
      const pending = nextWatch(nextWatch(lost, snapshot(615, 8, 112), context).watch, snapshot(645, 8, 112), context);
      assert.equal(pending.advance, undefined);
      return nextWatch(pending.watch, snapshot(675, 8, 112), context);
    };
    const result = recover(matches);
    assert.equal(result.advance?.startedAt, minute(30));
    assert.equal(result.watch.last_valid_games, 8);
    assert.equal(recover(matches.slice(0, 3)).advance, undefined);
  });

  test('ajusta el inicio al partido propio que cuadra con el contador de la temporada nueva', () => {
    const result = nextWatch(steps([30, 60]).watch, snapshot(90, 2), ctx({ ownLeagueMatches: [minute(5), minute(15), minute(45)] }));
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

  test('EA no disponible conserva la persistencia pero no suma capturas ni prueba el reinicio', () => {
    const context = ctx({ witnesses: [witness('1')] });
    const before = steps([15, 55, 70], context).watch;
    assert.equal(classifyCapture(before, snapshot(60, 33)), 'activa');
    const failed = { ...snapshot(80, 1), hasOverall: false };
    assert.equal(classifyCapture(before, failed), 'ea_no_disponible');
    const decision = nextWatch(before, failed, context);
    const lost = decision.watch;
    assert.equal(lost.last_valid_at, minute(0));
    assert.equal(lost.missing_count, 3);
    assert.equal(lost.missing_since, minute(15));
    assert.equal(lost.unavailable_since, minute(80));
    assert.equal(decision.advance, undefined);
    assert.equal(decision.needsWitnesses, undefined);
    assert.equal(nextWatch(lost, { ...failed, captured_at: minute(85) }, context).watch.unavailable_since, minute(80));
    const result = nextWatch(lost, snapshot(90), context);
    assert.equal(result.advance?.evidence.capturas_en_transicion, 4);
    assert.equal(result.advance?.startedAt, minute(15));
    assert.deepEqual(nextWatch(lost, snapshot(30), context).watch, lost);
    assert.equal(nextWatch(initialWatch(minute(60), null), snapshot(60), context).watch.status, 'activa');
  });
});
