// Señales de la fórmula de Mejor jugador en un club: qué se relaciona con los puntos y qué pesos
// conviene revisar. Son asociaciones: no demuestran la causa ni cambian el puntaje.
import { BEST_CRITERIA, fmtNum, LEVEL_FACTOR_ON, olsFE, POINTS_OF, RIVAL_EVEN_GAP, skillGap, SUB } from '../../dashboard/calc.js';

const EVAL_MIN_MATCHES = 10;
const EVAL_FULL_THRESHOLD = 3.2; // margen conservador para los contrastes simultáneos

const EVAL_HALF_THRESHOLD = 2;

/**
 * @returns {{ matches: number, players: number, status: string, b?: number, se?: number, n?: number, clear?: boolean }}
 */
function evalFit(data, controls = ['sk', 'own']) {
  const valid = data.filter((r) => r.x != null && [r.x, r.y, ...controls.map((k) => r[k])].every(Number.isFinite));
  const comparable = (sample) => {
    const counts = new Map();
    for (const row of sample) counts.set(row.g, (counts.get(row.g) ?? 0) + 1);
    return sample.filter((row) => counts.get(row.g) >= 2);
  };
  const rows = comparable(valid);
  const matches = [...new Map(rows.map((r) => [r.id, r.at]))].sort(([a, t], [b, u]) => t.localeCompare(u) || String(a).localeCompare(String(b)));
  const summary = { matches: matches.length, players: new Set(rows.flatMap((r) => r.players)).size };
  const fit = (sample, min) => {
    const used = comparable(sample);
    if (new Set(used.map((r) => r.id)).size < min) return null;
    if (used.some((r) => r.g != null) && new Set(used.map((r) => r.g)).size < 2) return null;
    const result = olsFE(
      used,
      'y',
      ['x', ...controls],
      (r) => r.g,
      (r) => r.id,
    );
    return result && Number.isFinite(result.se) && result.se > 0 ? result : null;
  };
  const full = fit(rows, EVAL_MIN_MATCHES * 2);
  if (!full) return { ...summary, status: 'insufficient' };
  const first = new Set(matches.slice(0, Math.floor(matches.length / 2)).map(([id]) => id));
  const early = fit(
    rows.filter((r) => first.has(r.id)),
    EVAL_MIN_MATCHES,
  );
  const late = fit(
    rows.filter((r) => !first.has(r.id)),
    EVAL_MIN_MATCHES,
  );
  if (!early || !late) return { ...summary, ...full, status: 'insufficient' };
  const clear = Math.abs(full.b) >= EVAL_FULL_THRESHOLD * full.se && [early, late].every((part) => Math.sign(part.b) === Math.sign(full.b) && Math.abs(part.b) >= EVAL_HALF_THRESHOLD * part.se);
  return { ...summary, ...full, clear, status: clear ? 'replicated' : 'unconfirmed' };
}

const evalPlayerMeta = (t) => ({ id: t.match_id, at: t.played_at, players: [t.person_id], g: t.person_id });

const evalMatchMeta = (g) => ({ id: g.id, at: g.at, players: g.field.map((t) => t.person_id), g: null });

const p90of = (k) => (t) => (t[k] == null ? null : (Number(t[k]) * 5400) / Number(t.seconds_played));

const evalWeight = (key) => BEST_CRITERIA.find((criterion) => criterion.key === key)?.weight;

const evalTotal = (parts) => parts.reduce((total, { w }) => total + w, 0);

const evalSubWeights = (parts) => `${parts.map(({ label, w }) => `${label} ${w}`).join(' · ')} (de ${evalTotal(parts)})`;

/**
 * Calcula las señales con las actuaciones de un solo club.
 * @param {{ timeline: any[], oppPlayers?: any[] }} data
 */
export function formulaSignals({ timeline, oppPlayers = [] }) {
  /** Un registro por partido: nuestros humanos de campo y los tiros rivales desde el área. */
  function evalMatches() {
    const oppBox = new Map();
    // #171: si a algún humano rival le falta el desglose por zonas, el total del partido no se
    // conoce: el partido queda sin dato en vez de sumar solo una parte de los tiros.
    const partial = new Set();
    const rivals = new Map();
    const matchKey = (t) => `${Date.parse(t.played_at)}|${t.match_type}`;
    for (const o of oppPlayers) {
      const key = matchKey(o);
      rivals.set(key, (rivals.get(key) ?? 0) + 1);
      if (o.box_shots_on_exp == null || o.box_shots_off_exp == null) {
        partial.add(key);
        continue;
      }
      oppBox.set(key, (oppBox.get(key) ?? 0) + Number(o.box_shots_on_exp) + Number(o.box_shots_off_exp));
    }
    for (const key of partial) oppBox.delete(key);
    const by = new Map();
    for (const t of timeline) {
      if (t.incomplete || !(Number(t.seconds_played) > 0)) continue;
      const g = by.get(t.match_id) ?? {
        id: t.match_id,
        at: t.played_at,
        // #171: matchKey() usa played_at; sin este campo el cruce con los tiros rivales no encontraba nada.
        played_at: t.played_at,
        match_type: t.match_type,
        opponent_humans: t.opponent_humans,
        outcome: t.outcome,
        ga: Number(t.goals_against),
        sk: skillGap(t) ?? NaN,
        opp: Number(t.opponent_skill_rating) / 100,
        club: Number(t.club_skill_rating) / 100,
        rows: [],
      };
      g.rows.push(t);
      by.set(t.match_id, g);
    }
    // Sin las filas de todos los humanos rivales, la suma de tiros quedaría corta.
    const boxOf = (g) => {
      const key = matchKey(g);
      const complete = g.opponent_humans == null || rivals.get(key) === Number(g.opponent_humans);
      return counts.get(key) === 1 && complete ? (oppBox.get(key) ?? null) : null;
    };
    const counts = new Map();
    for (const g of by.values()) counts.set(matchKey(g), (counts.get(matchKey(g)) ?? 0) + 1);
    return [...by.values()].filter((g) => Number.isFinite(g.sk)).map((g) => ({ ...g, pts: POINTS_OF[g.outcome] ?? 0, box: boxOf(g), field: g.rows.filter((t) => t.position !== 'goalkeeper') }));
  }

  /** Registros jugador-partido de campo, 30+ min, sin abandonos, con la diferencia de nivel. */
  const evalPlayerRows = () => timeline.filter((t) => !t.incomplete && Number(t.seconds_played) >= 1800 && t.position && t.position !== 'goalkeeper' && skillGap(t) != null);

  /** Efecto de +1 desviación típica de un dato en los puntos, cada jugador contra sí mismo. */
  function evalPerSd(f, y = (t) => POINTS_OF[t.outcome] ?? 0) {
    const rows = evalPlayerRows()
      .map((t) => ({ ...evalPlayerMeta(t), x: f(t), y: y(t), sk: skillGap(t) / 100, own: Number(t.team_size) || 0 }))
      .filter((r) => r.x != null && Number.isFinite(r.x));
    const fit = evalFit(rows);
    if (fit.b == null) return fit;
    const m = rows.reduce((a, r) => a + r.x, 0) / rows.length,
      sd = Math.sqrt(rows.reduce((a, r) => a + (r.x - m) ** 2, 0) / (rows.length - 1));
    return { ...fit, b: fit.b * sd, se: fit.se * sd };
  }

  /** Relación de cada dato con los puntos del equipo, de mayor a menor. */
  function pointsAssociation() {
    /** @type {Array<[string, (t: any) => number | null]>} */
    const D = [
      ['Calificación', (t) => (t.rating == null ? null : Number(t.rating))],
      ['G+A por 90 min', (t) => ((Number(t.goals) + Number(t.assists)) * 5400) / Number(t.seconds_played)],
      ['Tiros por 90 min', p90of('shots')],
      [
        '% de tiros desde el área*',
        (t) => {
          const b = Number(t.box_shots_on_exp ?? NaN) + Number(t.box_shots_off_exp ?? 0),
            o = Number(t.outside_shots_on_exp ?? 0) + Number(t.outside_shots_off_exp ?? 0);
          return b + o > 0 ? (100 * b) / (b + o) : null;
        },
      ],
      ['Precisión de pase', (t) => (Number(t.pass_attempts) > 0 ? (100 * Number(t.passes_made)) / Number(t.pass_attempts) : null)],
      ['Pases completados por 90 min', p90of('passes_made')],
      ['% de entradas ganadas', (t) => (Number(t.tackle_attempts) > 0 ? (100 * Number(t.tackles_made)) / Number(t.tackle_attempts) : null)],
      ['Entradas intentadas por 90 min', p90of('tackle_attempts')],
      ['Intercepciones por 90 min*', p90of('interceptions_exp')],
      ['Pérdidas por 90 min*', p90of('possession_lost_exp')],
      [
        'Fuera de posición %*',
        (t) => {
          const a = Number(t.in_position_exp ?? NaN),
            b = Number(t.out_of_position_exp ?? 0);
          return a + b > 0 ? (100 * b) / (a + b) : null;
        },
      ],
    ];
    const rows = D.map(([label, f]) => ({ label, ...evalPerSd(f) }))
      .filter((r) => r.b != null)
      .sort((a, b) => b.b - a.b);
    return rows;
  }

  function evalItems() {
    const items = [];
    const ev = (label, fit, unit) => ({ label, fit, unit });
    const matches = evalMatches();
    const mrow = (x, y) => matches.map((g) => ({ ...evalMatchMeta(g), x: x(g), y: y(g), sk: g.sk / 100, own: g.rows.length })).filter((r) => r.x != null && Number.isFinite(r.x) && r.y != null);
    const tackPct = (g) => {
      const a = g.field.reduce((s, t) => s + Number(t.tackle_attempts ?? 0), 0);
      return a >= 3 ? (100 * g.field.reduce((s, t) => s + Number(t.tackles_made ?? 0), 0)) / a / 10 : null;
    };
    const defVol = (g) => {
      const sec = g.field.reduce((s, t) => s + Number(t.seconds_played), 0);
      return sec ? (g.field.reduce((s, t) => s + Number(t.tackle_attempts ?? 0) + Number(t.interceptions_exp ?? 0), 0) * 5400) / sec : null;
    };

    // 1. Defensa: eficacia o cantidad.
    const dEffPts = evalFit(mrow(tackPct, (g) => g.pts)),
      dEffBox = evalFit(mrow(tackPct, (g) => g.box)),
      dVolPts = evalFit(mrow(defVol, (g) => g.pts)),
      dVolGa = evalFit(mrow(defVol, (g) => g.ga));
    const defenseTotal = evalTotal(SUB.defense);
    const tackleWeight = SUB.defense.find(({ label }) => label === '% de entradas ganadas')?.w ?? 0;
    let alert = null;
    if ((dVolPts?.clear && dVolPts.b > 0) || (dVolGa?.clear && dVolGa.b < 0)) alert = 'La cantidad de acciones defensivas ya se relaciona con los resultados: revisar si vuelve a pesar más.';
    else if (dEffPts?.clear && dEffPts.b > 0) alert = 'Ganar las entradas ya se relaciona claramente con sumar puntos: evaluar si la eficacia debe pesar más.';
    items.push({
      id: 'defense',
      current: `Pesos de Defensa (de ${defenseTotal}): acierto en entradas ${tackleWeight} · cantidad ${defenseTotal - tackleWeight}`,
      alert,
      evidence: [
        ev('Diez puntos porcentuales más de entradas ganadas · cambio en puntos por partido', dEffPts, 'pts'),
        ev('Diez puntos porcentuales más de entradas ganadas · cambio en tiros del rival desde el área*', dEffBox, 'tiros'),
        ev('Una acción defensiva más por jugador y por 90 min* · cambio en puntos', dVolPts, 'pts'),
        ev('Una acción defensiva más por jugador y por 90 min* · cambio en goles recibidos', dVolGa, 'goles'),
      ],
    });

    // 2. Ataque: terminar o conducir (efecto de una desviación típica en los puntos).
    /** @type {Array<[string, (t: any) => number | null]>} */
    const A = [
      ['Tiros por 90 min', p90of('shots')],
      ['Conversión de tiros', (t) => (Number(t.shots) > 0 ? (100 * Number(t.goals)) / Number(t.shots) : null)],
      ['Regates por 90 min*', p90of('dribbles_exp')],
      ['Rivales superados por 90 min*', p90of('beats_exp')],
      ['Conducciones por 90 min*', p90of('carries_exp')],
      ['Faltas recibidas por 90 min*', p90of('fouls_won_exp')],
    ];
    const aFits = A.flatMap(([l, f]) => {
      const part = SUB.attack.find(({ label }) => label === l);
      return part ? [{ l, w: part.w, fit: evalPerSd(f) }] : [];
    });
    const rising = aFits.filter((x) => x.w <= 5 && x.fit?.clear && x.fit.b > 0).map((x) => x.l);
    items.push({
      id: 'attack',
      current: evalSubWeights(SUB.attack),
      alert: rising.length ? `${rising.join(', ')} se relaciona con sumar puntos en ambos tramos: evaluar su peso.` : null,
      evidence: aFits.map((x) => ev(`${x.l} por encima de su valor habitual · cambio en puntos por partido`, x.fit, 'pts')),
    });

    // 2b. Pase: avanzar o acumular. Efecto de una desviación típica en los puntos y en los goles a favor.
    const pct2 = (ok, ko) => (t) => {
      const a = ok.reduce((s, k) => s + Number(t[k] ?? 0), 0),
        b = ko.reduce((s, k) => s + Number(t[k] ?? 0), 0);
      return t[ok[0]] == null || a + b === 0 ? null : (100 * a) / (a + b);
    };
    const P = [
      ['Pases filtrados por 90 min*', p90of('through_passes_exp')],
      ['% de acierto en pases hacia adelante*', pct2(['forward_passes_ok_exp'], ['forward_passes_failed_exp'])],
      ['% de mejores decisiones de pase*', pct2(['best_option_exp'], ['should_have_passed_exp'])],
      ['Pases completados por 90 min', p90of('passes_made')],
      ['% de acierto en pases largos*', pct2(['long_passes_ok_exp'], ['long_passes_failed_exp'])],
      ['Pases al primer toque por 90 min*', p90of('first_time_passes_exp')],
    ];
    const pFits = P.map(([l, f]) => ({ l, pts: evalPerSd(f), gf: evalPerSd(f, (t) => Number(t.goals_for)) }));
    const pRise = pFits.filter((x) => x.pts?.clear && x.pts.b > 0).map((x) => x.l);
    items.push({
      id: 'passing',
      current: evalSubWeights(SUB.passing),
      alert: pRise.length ? `${pRise.join(', ')} ya se relaciona claramente con sumar puntos: evaluar subir su peso.` : null,
      evidence: pFits.flatMap((x) => [
        ev(`${x.l} por encima de su valor habitual · cambio en puntos por partido`, x.pts, 'pts'),
        ev(`${x.l} por encima de su valor habitual · cambio en goles a favor por partido`, x.gf, 'goles'),
      ]),
    });

    // 3. Humanos en cancha.
    const hRating = evalFit(
      evalPlayerRows()
        .filter((t) => t.rating != null)
        .map((t) => ({ ...evalPlayerMeta(t), x: Number(t.team_size) || 0, y: Number(t.rating), sk: skillGap(t) / 100 })),
      ['sk'],
    );
    const hPts = evalFit(
      matches.map((g) => ({ ...evalMatchMeta(g), x: g.rows.length, y: g.pts, sk: g.sk / 100 })),
      ['sk'],
    );
    items.push({
      id: 'humans',
      current: 'La calificación y los datos por 90 min se ajustan según cuántos jugadores del club estuvieron en cancha.',
      alert: hPts.clear ? 'El número de humanos se relaciona con el resultado en ambos tramos: revisar la corrección.' : null,
      evidence: [ev('+1 humano propio → calificación de cada jugador', hRating, 'de calificación'), ev('+1 humano propio → puntos del equipo', hPts, 'pts')],
    });

    // 4. Ubicación.
    const oop = (t) => {
      const a = Number(t.in_position_exp ?? NaN),
        b = Number(t.out_of_position_exp ?? 0);
      return a + b > 0 ? (100 * b) / (a + b) / 10 : null;
    };
    const pl = (f, y) =>
      evalPlayerRows()
        .map((t) => ({ ...evalPlayerMeta(t), x: f(t), y: y(t), sk: skillGap(t) / 100, own: Number(t.team_size) || 0 }))
        .filter((r) => r.x != null && Number.isFinite(r.x));
    const uGa = evalFit(pl(oop, (t) => Number(t.goals_against))),
      uPts = evalFit(pl(oop, (t) => POINTS_OF[t.outcome] ?? 0));
    items.push({
      id: 'position',
      current: `peso ${evalWeight('positioning')}, frente a los demás de la posición`,
      alert: (uGa?.clear && uGa.b > 0) || (uPts?.clear && uPts.b < 0) ? 'Salir de posición ya se relaciona claramente con peores resultados: evaluar subir su peso.' : null,
      evidence: [
        ev('Diez puntos porcentuales más de avisos fuera de posición* · cambio en goles recibidos', uGa, 'goles'),
        ev('Diez puntos porcentuales más de avisos fuera de posición* · cambio en puntos', uPts, 'pts'),
      ],
    });

    // 5. Tarjetas.
    const cards = (g) => g.field.reduce((s, t) => s + Number(t.yellow_cards_exp ?? 0) + 3 * Number(t.red_cards ?? 0), 0);
    const cPts = evalFit(mrow(cards, (g) => g.pts)),
      cGa = evalFit(mrow(cards, (g) => g.ga));
    items.push({
      id: 'cards',
      current: `Juego limpio, peso ${evalWeight('fairplay')}`,
      alert: (cPts?.clear && cPts.b < 0) || (cGa?.clear && cGa.b > 0) ? 'Las tarjetas ya se relacionan claramente con peores resultados: evaluar que cada tarjeta reste.' : null,
      evidence: [
        ev('Un punto más de tarjetas del equipo* (una roja pesa tres) · cambio en puntos', cPts, 'pts'),
        ev('Un punto más de tarjetas del equipo* (una roja pesa tres) · cambio en goles recibidos', cGa, 'goles'),
      ],
    });

    // 6. Media del Pro (factor de nivel, apagado), con el paso de las semanas como control.
    const t0 = timeline.reduce((oldest, t) => Math.min(oldest, Date.parse(t.played_at)), Infinity);
    const lvl = evalFit(
      evalPlayerRows()
        .filter((t) => t.pro_overall != null && t.rating != null)
        .map((t) => ({
          ...evalPlayerMeta(t),
          x: Number(t.pro_overall),
          y: Number(t.rating),
          sk: skillGap(t) / 100,
          own: Number(t.team_size) || 0,
          wk: (Date.parse(t.played_at) - t0) / 6048e5,
        })),
      ['sk', 'own', 'wk'],
    );
    items.push({
      id: 'level',
      current: LEVEL_FACTOR_ON ? 'Ajuste por media del Pro activo' : 'La media del Pro queda fuera del puntaje',
      alert:
        !LEVEL_FACTOR_ON && lvl?.clear && lvl.b > 0 ? 'Una media del Pro más alta se relaciona con una mejor calificación en ambos tramos. Conviene revisar el ajuste, que sigue desactivado.' : null,
      evidence: [ev('+1 punto de media → calificación (con el paso de las semanas como control)', lvl, 'de calificación')],
    });

    // 7. Diferencia de nivel: usar la resta supone que, con el mismo rival, un nivel
    // propio más alto va con mejores resultados. Con las semanas como control: el nivel sube con el tiempo.
    const weekOf = (at) => (Date.parse(at) - t0) / 6048e5;
    const gapControls = ['opp', 'own', 'wk'];
    const gPts = evalFit(
        matches.map((g) => ({ ...evalMatchMeta(g), x: g.club, y: g.pts, opp: g.opp, own: g.rows.length, wk: weekOf(g.at) })),
        gapControls,
      ),
      gRating = evalFit(
        evalPlayerRows()
          .filter((t) => t.rating != null)
          .map((t) => ({
            ...evalPlayerMeta(t),
            x: Number(t.club_skill_rating) / 100,
            y: Number(t.rating),
            opp: Number(t.opponent_skill_rating) / 100,
            own: Number(t.team_size) || 0,
            wk: weekOf(t.played_at),
          })),
        gapControls,
      );
    items.push({
      id: 'skill-gap',
      current: `La dificultad usa el nivel del rival menos el nuestro. Hasta ${RIVAL_EVEN_GAP} puntos de diferencia, el rival es parejo.`,
      alert: [gPts, gRating].some((f) => f.clear && f.b < 0)
        ? 'Contra rivales del mismo nivel, tener un nivel propio más alto se relaciona con peores resultados. Conviene revisar si se usa la diferencia.'
        : null,
      evidence: [
        ev('+100 puntos de nivel propio contra un rival del mismo nivel → puntos del equipo', gPts, 'pts'),
        ev('+100 puntos de nivel propio contra un rival del mismo nivel → calificación', gRating, 'de calificación'),
      ],
    });
    return items;
  }

  return { matches: evalMatches(), items: evalItems(), association: pointsAssociation() };
}

const signed = (v) => `${v >= 0 ? '+' : '−'}${fmtNum(Math.abs(v), 2)}`;
const fitText = (fit, unit) => {
  const sample = `${fit.matches} PJ, ${fit.players} jugadores`;
  if (fit.b == null) return `muestra insuficiente (${sample})`;
  const status = { replicated: ' · misma dirección en las dos mitades', insufficient: ' · muestra insuficiente para confirmar' }[fit.status] ?? '';
  return `${signed(fit.b)} ± ${fmtNum(fit.se, 2)} ${unit} (${sample})${status}`;
};

export function printSignals({ items, association }, titles) {
  console.log('  Señales por tema (cada jugador frente a sí mismo o resultados del equipo)');
  for (const { id, current, alert, evidence } of items) {
    console.log(`    ${titles.get(id) ?? id} · en uso: ${current}`);
    if (alert) console.log(`      ⚠ ${alert}`);
    for (const { label, fit, unit } of evidence) console.log(`      ${label}: ${fitText(fit, unit)}`);
  }
  console.log('  Relación de cada dato con los puntos del equipo (una desviación típica más)');
  for (const { label, ...fit } of association) console.log(`    ${label}: ${fitText(fit, 'pts')}`);
}
