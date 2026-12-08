// Mediciones de la fórmula del mejor jugador (revisión cada 15 partidos de un club).
// Uso: node tools/evaluar-formula/medir.mjs <carpeta con r50.json>
// En las regresiones de criterios, cada jugador se compara consigo mismo (efecto fijo).
// La salida lleva nombres de jugadores: es para mirarla en la terminal, NO para publicarla.
import fs from 'node:fs';
import { olsFE } from '../../dashboard/calc.js';
import { printReview } from './revision.mjs';
const S = process.argv[2];
const capture = JSON.parse(fs.readFileSync(S + '/r50.json', 'utf8'));
const { clubs, matches, pms, opp } = capture;
printReview(capture);
const N = (v) => (v == null || v === '' ? null : Number(v));
const pts = (o) => (o === 'win' ? 3 : o === 'draw' ? 1 : 0);
const mById = new Map(matches.map((m) => [m.match_id + '|' + m.club_id, m]));
const clubName = new Map(clubs.map((c) => [c.club_id, c.name]));

// --- OLS con efecto fijo (demeaning por grupo) ---
function inv(A) {
  const n = A.length;
  const M = A.map((r, i) => [...r, ...A.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i];
    for (let j = 0; j < 2 * n; j++) M[i][j] /= d;
    for (let k = 0; k < n; k++)
      if (k !== i) {
        const f = M[k][i];
        for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j];
      }
  }
  return M.map((r) => r.slice(n));
}
function feOls(rows, yK, xKs, gK) {
  const g = new Map();
  for (const r of rows) {
    const k = gK(r);
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(r);
  }
  const Y = [],
    X = [];
  for (const rs of g.values()) {
    if (rs.length < 2) continue;
    const my = rs.reduce((a, r) => a + r[yK], 0) / rs.length;
    const mx = xKs.map((k) => rs.reduce((a, r) => a + r[k], 0) / rs.length);
    for (const r of rs) {
      Y.push(r[yK] - my);
      X.push(xKs.map((k, i) => r[k] - mx[i]));
    }
  }
  const p = xKs.length,
    n = Y.length,
    G = g.size;
  const XtX = xKs.map((_, i) => xKs.map((_, j) => X.reduce((a, x) => a + x[i] * x[j], 0)));
  const XtY = xKs.map((_, i) => X.reduce((a, x, t) => a + x[i] * Y[t], 0));
  const Ai = inv(XtX);
  const b = Ai.map((r) => r.reduce((a, v, j) => a + v * XtY[j], 0));
  const res = Y.map((y, t) => y - X[t].reduce((a, v, j) => a + v * b[j], 0));
  const sse = res.reduce((a, e) => a + e * e, 0),
    sst = Y.reduce((a, y) => a + y * y, 0);
  const s2 = sse / (n - p - G);
  return { n, groups: G, r2: 1 - sse / sst, coef: Object.fromEntries(xKs.map((k, i) => [k, [b[i], Math.sqrt(s2 * Ai[i][i])]])) };
}
const fmt = (o) =>
  `n=${o.n} grupos=${o.groups} R2within=${o.r2.toFixed(3)}  ` +
  Object.entries(o.coef)
    .map(([k, [b, se]]) => `${k} ${b >= 0 ? '+' : ''}${b.toFixed(3)} ±${se.toFixed(3)} (t ${(b / se).toFixed(1)})`)
    .join(' | ');
const corr = (a, b) => {
  const n = a.length,
    ma = a.reduce((x, y) => x + y, 0) / n,
    mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0,
    saa = 0,
    sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
};

// --- filas base ---
const base = pms
  .filter((r) => !r.incomplete && N(r.seconds_played) >= 2700 && r.rating != null)
  .map((r) => {
    const m = mById.get(r.match_id + '|' + r.club_id) || {};
    const min = N(r.seconds_played) / 60;
    return {
      ...r,
      rat: N(r.rating),
      own: N(r.team_size),
      oppH: N(m.opponent_humans ?? r.opponent_humans),
      sk: N(r.opponent_skill_rating) / 100,
      pts: pts(r.outcome),
      ovr: N(r.pro_overall),
      min,
      p90: 90 / min,
      grp: r.person_id + '|' + r.club_id,
      ga: N(r.goals_against),
      gf: N(r.goals_for),
    };
  });
const field = base.filter((r) => r.position !== 'goalkeeper' && r.oppH != null && r.sk != null && r.own != null);
console.log('== Registros de campo 45+ min sin abandonos:', field.length, Object.fromEntries(clubs.map((c) => [c.name, field.filter((r) => r.club_id === c.club_id).length])));

console.log('\n== 1. Calificación ~ humanos propios + humanos rivales + nivel rival/100 (EF persona×club)');
console.log(fmt(feOls(field, 'rat', ['own', 'oppH', 'sk'], (r) => r.grp)));
console.log('   solo propios + nivel:');
console.log('   ' + fmt(feOls(field, 'rat', ['own', 'sk'], (r) => r.grp)));
for (const c of clubs)
  console.log(
    `   ${c.name}: ` +
      fmt(
        feOls(
          field.filter((r) => r.club_id === c.club_id),
          'rat',
          ['own', 'oppH', 'sk'],
          (r) => r.grp,
        ),
      ),
  );
console.log('\n== 2. Puntos ~ mismo modelo (EF persona×club)');
console.log(fmt(feOls(field, 'pts', ['own', 'oppH', 'sk'], (r) => r.grp)));

console.log('\n== 3. Media del Pro (exacta por partido) → calificación, con humanos y nivel rival');
const wo = field.filter((r) => r.ovr != null);
console.log(fmt(feOls(wo, 'rat', ['ovr', 'own', 'sk'], (r) => r.grp)));
console.log('   → puntos: ' + fmt(feOls(wo, 'pts', ['ovr', 'own', 'sk'], (r) => r.grp)));
// #146: la media del Pro y la calificación suben con el tiempo. Con las semanas como control
// se separa el efecto de la media del de "todos mejoran" (revisión del 2026-12-08: t 2,9 → 0,5).
{
  const t0 = Math.min(...wo.map((r) => Date.parse(r.played_at)));
  const withWeeks = wo.map((r) => ({ ...r, wk: (Date.parse(r.played_at) - t0) / (7 * 864e5) }));
  const base3 = ['ovr', 'own', 'sk'];
  const vars = ['ovr', 'wk', 'own', 'sk'];
  // Si la media y el tiempo avanzan juntos, el modelo no puede separarlos: "no estimable", no NaN.
  const show = (rows, y, xs) => {
    const o = feOls(rows, y, xs, (r) => r.grp);
    const ok = o && Object.values(o.coef).every(([b, se]) => Number.isFinite(b) && Number.isFinite(se) && se > 0);
    return ok ? fmt(o) : `no estimable (n=${o?.n ?? rows.length}; la media del Pro y el tiempo se mueven juntos o hay muy pocos datos)`;
  };
  console.log('   con las semanas como control → calificación: ' + show(withWeeks, 'rat', vars));
  console.log('   con las semanas como control → puntos: ' + show(withWeeks, 'pts', vars));
  for (const c of clubs) {
    const rs = withWeeks.filter((r) => r.club_id === c.club_id);
    for (const [y, name] of [
      ['rat', 'calificación'],
      ['pts', 'puntos'],
    ]) {
      console.log(`   ${c.name} → ${name}: sin semanas ${show(rs, y, base3)}`);
      console.log(`   ${c.name} → ${name}: con semanas ${show(rs, y, vars)}`);
    }
  }
}

// --- 4. Ubicación por posición ---
console.log('\n== 4. Ubicación* (% en posición) por posición');
const allRows = pms.filter((r) => !r.incomplete);
for (const pos of ['forward', 'midfielder', 'defender', 'goalkeeper']) {
  const rs = allRows.filter((r) => r.position === pos && N(r.in_position_exp) != null);
  const i = rs.reduce((a, r) => a + N(r.in_position_exp), 0),
    o = rs.reduce((a, r) => a + N(r.out_of_position_exp), 0);
  console.log(`   ${pos}: ${rs.length} registros, ${((100 * i) / (i + o)).toFixed(1)} %`);
}
// relación con puntos dentro de cada persona
const ub = field.filter((r) => N(r.in_position_exp) + N(r.out_of_position_exp) > 0).map((r) => ({ ...r, ubi: (100 * N(r.in_position_exp)) / (N(r.in_position_exp) + N(r.out_of_position_exp)) }));
console.log('   Ubicación → puntos (EF persona×club×posición), con nivel rival: ' + fmt(feOls(ub, 'pts', ['ubi', 'sk'], (r) => r.grp + '|' + r.position)));
console.log('   Ubicación → calificación: ' + fmt(feOls(ub, 'rat', ['ubi', 'sk'], (r) => r.grp + '|' + r.position)));

// --- 5. Defensa: volumen frente a eficacia → goles recibidos y puntos ---
console.log('\n== 5. Defensa (defensas y medios): volumen vs eficacia → goles recibidos, puntos (EF persona×club×posición, con nivel rival)');
const df = field
  .filter((r) => ['defender', 'midfielder'].includes(r.position))
  .map((r) => ({
    ...r,
    tk90: N(r.tackles_made) * r.p90,
    ta: N(r.tackle_attempts),
    tkPct: N(r.tackle_attempts) > 0 ? (100 * N(r.tackles_made)) / N(r.tackle_attempts) : null,
    int90: N(r.interceptions_exp) * r.p90,
    rec90: N(r.possession_won_exp) * r.p90,
    air90: N(r.aerial_duels_won_exp) * r.p90,
  }));
const vol = df.map((r) => ({ ...r, vol: r.tk90 + r.int90 + r.rec90 }));
for (const y of ['ga', 'pts']) {
  console.log(`   ${y} ~ volumen (entradas+intercep.+recup./90): ` + fmt(feOls(vol, y, ['vol', 'sk'], (r) => r.grp + '|' + r.position)));
  const eff = df.filter((r) => r.ta >= 3);
  console.log(`   ${y} ~ % de entradas (≥3 intentos): ` + fmt(feOls(eff, y, ['tkPct', 'sk'], (r) => r.grp + '|' + r.position)));
  console.log(`   ${y} ~ entradas/90 + intercep./90 + recup./90 + aéreos/90: ` + fmt(feOls(df, y, ['tk90', 'int90', 'rec90', 'air90', 'sk'], (r) => r.grp + '|' + r.position)));
}

// --- 6. Cada dato de la fórmula frente a los puntos (dentro de cada persona y posición) ---
console.log('\n== 6. Datos frente a puntos (r parcial dentro de persona×club×posición; campo 45+ min)');
const metrics = {
  Calificación: (r) => r.rat,
  'G+A/90': (r) => (N(r.goals) + N(r.assists)) * r.p90,
  MVP: (r) => (r.is_mom ? 1 : 0),
  'Tiros/90': (r) => N(r.shots) * r.p90,
  'Regates*/90': (r) => N(r.dribbles_exp) * r.p90,
  'Conducciones*/90': (r) => N(r.carries_exp) * r.p90,
  'Rival superado*/90': (r) => N(r.beats_exp) * r.p90,
  '% pase': (r) => (N(r.pass_attempts) > 0 ? N(r.passes_made) / N(r.pass_attempts) : null),
  'Pases/90': (r) => N(r.passes_made) * r.p90,
  'Pérdidas*/toque': (r) => {
    const d = N(r.passes_made) + N(r.carries_exp);
    return d > 0 ? N(r.possession_lost_exp) / d : null;
  },
  'Entradas/90': (r) => N(r.tackles_made) * r.p90,
  'Intercep.*/90': (r) => N(r.interceptions_exp) * r.p90,
  'Recup.*/90': (r) => N(r.possession_won_exp) * r.p90,
  'Aéreos*/90': (r) => N(r.aerial_duels_won_exp) * r.p90,
  'Ubicación*': (r) => {
    const t = N(r.in_position_exp) + N(r.out_of_position_exp);
    return t > 0 ? N(r.in_position_exp) / t : null;
  },
  'Tiros desde el área %*': (r) => {
    const a = N(r.box_shots_on_exp) + N(r.box_shots_off_exp),
      o = N(r.outside_shots_on_exp) + N(r.outside_shots_off_exp);
    return a + o > 0 ? a / (a + o) : null;
  },
  'Faltas*/90': (r) => N(r.fouls_exp) * r.p90,
};
const within = (rows, f, y) => {
  const g = new Map();
  for (const r of rows) {
    const v = f(r);
    if (v == null || !isFinite(v)) continue;
    const k = r.grp + '|' + r.position;
    if (!g.has(k)) g.set(k, []);
    g.get(k).push([v, y(r)]);
  }
  const a = [],
    b = [];
  for (const vs of g.values()) {
    if (vs.length < 3) continue;
    const mx = vs.reduce((s, v) => s + v[0], 0) / vs.length,
      my = vs.reduce((s, v) => s + v[1], 0) / vs.length;
    for (const [x, yy] of vs) {
      a.push(x - mx);
      b.push(yy - my);
    }
  }
  return { r: corr(a, b), n: a.length };
};
for (const [k, f] of Object.entries(metrics)) {
  const p = within(field, f, (r) => r.pts),
    q = within(field, f, (r) => r.rat);
  console.log(`   ${k.padEnd(24)} puntos r ${p.r.toFixed(2)}  calificación r ${q.r.toFixed(2)}  (n ${p.n})`);
}

console.log('\n== Solapamiento de G+A/90 con calificación y ataque');
const groupedByPosition = (r) => r.grp + '|' + r.position;
const redundant = field
  .filter((r) => r.position && ['goals', 'assists', 'shots', 'own', 'sk'].every((k) => N(r[k]) != null))
  .map((r) => ({
    ...r,
    gaa90: metrics['G+A/90'](r),
    sh90: metrics['Tiros/90'](r),
    conv: r.shots > 0 ? Number(r.goals) / Number(r.shots) : null,
  }));
function overlap(rows, includeConversion) {
  const sample = includeConversion ? rows.filter((r) => r.conv != null) : rows;
  const controls = includeConversion ? ['rat', 'sh90', 'conv', 'own', 'sk'] : ['rat', 'sh90', 'own', 'sk'];
  const xs = ['gaa90', ...controls];
  const fit = olsFE(sample, 'pts', xs, groupedByPosition, (r) => r.match_id + '|' + r.club_id);
  if (!fit) return null;
  const simpler = feOls(sample, 'pts', controls, groupedByPosition);
  const full = feOls(sample, 'pts', xs, groupedByPosition);
  const extra = Number.isFinite(full.r2 - simpler.r2) ? ((full.r2 - simpler.r2) * 100).toFixed(1) + ' pp' : 'indeterminado';
  return 'n=' + fit.n + ', efecto adicional ' + fit.b.toFixed(3) + ' ±' + fit.se.toFixed(3) + ' pts por +1 G+A/90, ΔR² interno ' + extra;
}
const samples = [['Ambos clubes', redundant]];
for (const club of clubs) {
  const rows = redundant.filter((r) => r.club_id === club.club_id).sort((a, b) => Date.parse(a.played_at) - Date.parse(b.played_at));
  const matches = [...new Set(rows.map((r) => r.match_id))];
  const first = new Set(matches.slice(0, Math.floor(matches.length / 2)));
  samples.push([club.name, rows], [club.name + ' / primera mitad', rows.filter((r) => first.has(r.match_id))], [club.name + ' / segunda mitad', rows.filter((r) => !first.has(r.match_id))]);
}
for (const [label, rows] of samples) {
  const pairs = [
    ['calificación', (r) => r.rat],
    ['tiros/90', (r) => r.sh90],
    ['conversión (con tiros)', (r) => r.conv],
  ];
  const results = pairs.map(([name, get]) => {
    const { r, n } = within(
      rows.filter((row) => get(row) != null),
      (row) => row.gaa90,
      get,
    );
    return name + ' r=' + r.toFixed(2) + ' (n=' + n + ')';
  });
  console.log('   ' + label + ': ' + results.join(' · '));
  for (const includeConversion of [false, true]) console.log('      ' + (includeConversion ? 'Con conversión: ' : 'Sin conversión: ') + (overlap(rows, includeConversion) ?? 'muestra insuficiente'));
}

console.log('\n== Cuida el balón: pases fallidos frente a pérdidas registradas');
const exposure = pms.filter((r) => !r.incomplete && Number(r.seconds_played) >= 2700 && [r.pass_attempts, r.passes_made, r.possession_lost_exp].every((v) => N(v) != null));
for (const club of clubs) {
  const rows = exposure.filter((r) => r.club_id === club.club_id);
  const fail = (r) => Number(r.pass_attempts) - Number(r.passes_made);
  const missed = rows.reduce((sum, r) => sum + fail(r), 0);
  const lost = rows.reduce((sum, r) => sum + Number(r.possession_lost_exp), 0);
  const more = rows.filter((r) => fail(r) > Number(r.possession_lost_exp)).length;
  console.log('   ' + club.name + ': ' + missed + ' pases fallidos, ' + lost + ' pérdidas registradas; ' + more + '/' + rows.length + ' actuaciones con más fallos que pérdidas.');
}

// --- 7. Calificación contada varias veces ---
console.log('\n== 7. Correlaciones por partido (campo 45+): calificación con G+A/90 y MVP');
console.log(
  '   r(cal, G+A/90)',
  corr(
    field.map((r) => r.rat),
    field.map(metrics['G+A/90']),
  ).toFixed(2),
  ' r(cal, MVP)',
  corr(
    field.map((r) => r.rat),
    field.map(metrics.MVP),
  ).toFixed(2),
  ' r(G+A/90, MVP)',
  corr(field.map(metrics['G+A/90']), field.map(metrics.MVP)).toFixed(2),
);

// --- 8. Código 212 frente a conducciones ---
const c212 = allRows.filter((r) => r.fb_use_the_ball_exp != null && r.carries_exp != null);
console.log(
  '\n== 8. Código 212 ("use the ball") vs conducciones: r',
  corr(
    c212.map((r) => N(r.fb_use_the_ball_exp)),
    c212.map((r) => N(r.carries_exp)),
  ).toFixed(2),
  'n',
  c212.length,
  '| vs pérdidas r',
  corr(
    c212.map((r) => N(r.fb_use_the_ball_exp)),
    c212.map((r) => N(r.possession_lost_exp)),
  ).toFixed(2),
);

// --- 9. Humanos en cancha por persona (Aston, 45+ min) ---
console.log('\n== 9. Calificación por humanos propios (45+ min, sin abandonos) y puntos del equipo');
for (const c of clubs) {
  const rs = field.filter((r) => r.club_id === c.club_id);
  const people = [...new Set(rs.map((r) => r.person_name))];
  for (const p of people) {
    const mine = rs.filter((r) => r.person_name === p);
    if (mine.length < 8) continue;
    const by = [2, 3, 4].map((h) => {
      const x = mine.filter((r) => (h === 4 ? r.own >= 4 : r.own === h));
      return x.length ? `${x.length}: ${(x.reduce((a, r) => a + r.rat, 0) / x.length).toFixed(2)}` : '—';
    });
    console.log(`   ${c.name} ${p}: 2h ${by[0]} | 3h ${by[1]} | 4+h ${by[2]}`);
  }
  const ms = matches.filter((m) => m.club_id === c.club_id);
  const ts = new Map(pms.filter((r) => r.club_id === c.club_id && !r.incomplete).map((r) => [r.match_id, N(r.team_size)]));
  const by = [2, 3, 4].map((h) => {
    const x = ms.filter((m) => ts.has(m.match_id) && (h === 4 ? ts.get(m.match_id) >= 4 : ts.get(m.match_id) === h));
    return `${h}${h === 4 ? '+' : ''}h ${x.length} pj ${(x.reduce((a, m) => a + pts(m.outcome), 0) / (x.length || 1)).toFixed(2)} pts`;
  });
  console.log(`   ${c.name} equipo: ${by.join(' | ')}`);
}

// ===== Código 212, MVP y farmeo =====
{
  // 212, MVP y "farmeo" a fondo. Se pega detrás del prefijo de r50-stats (feOls, corr, base...).
  const opp2 = JSON.parse(fs.readFileSync(S + '/r50.json', 'utf8')).opp;
  const W = (k) => (r) => N(r[k]) ?? 0;
  const all = pms.filter((r) => !r.incomplete && N(r.seconds_played) >= 600);
  const grpP = (r) => r.person_id + '|' + r.club_id + '|' + r.position;
  const add = (r) => ({ ...r, p90: 5400 / N(r.seconds_played), grp: grpP(r) });

  console.log('== A. Código 212');
  const a = all.map(add);
  const v = (f) => a.map(f);
  const c212 = v(W('fb_use_the_ball_exp'));
  const tot = c212.reduce((x, y) => x + y, 0);
  console.log('  total', tot, 'en', a.length, 'registros; por partido medio', (tot / a.length).toFixed(2), '; registros con 0:', c212.filter((x) => x === 0).length);
  for (const pos of ['forward', 'midfielder', 'defender', 'goalkeeper']) {
    const rs = a.filter((r) => r.position === pos);
    if (!rs.length) continue;
    console.log(`  ${pos}: ${(rs.reduce((x, r) => x + W('fb_use_the_ball_exp')(r) * r.p90, 0) / rs.length).toFixed(2)} por 90 (n ${rs.length})`);
  }
  const feats = {
    pérdidas: 'possession_lost_exp',
    conducciones: 'carries_exp',
    'le quitan el balón (dispossessed)': 'dispossessed_exp',
    'pases intentados': 'pass_attempts',
    'pases fallados': null,
    regates: 'dribbles_exp',
    'rival superado': 'beats_exp',
    '182 debió pasar a otro': 'should_have_passed_exp',
    '175 sin buena opción': 'fb_no_good_option_exp',
    '176 buena opción': 'fb_good_option_exp',
    '207 elige tu pase': 'fb_pick_your_pass_exp',
    '183 eligió pasar': 'fb_chose_to_pass_exp',
    '179 debió tirar': 'fb_should_have_shot_exp',
    tiros: 'shots',
    goles: 'goals',
  };
  const val = (r, k, name) => (name === 'pases fallados' ? N(r.pass_attempts) - N(r.passes_made) : (N(r[k]) ?? 0));
  const within = (rows, fx, fy) => {
    const g = new Map();
    for (const r of rows) {
      const k = r.grp;
      if (!g.has(k)) g.set(k, []);
      g.get(k).push([fx(r), fy(r)]);
    }
    const A = [],
      B = [];
    for (const vs of g.values()) {
      if (vs.length < 3) continue;
      const mx = vs.reduce((s, x) => s + x[0], 0) / vs.length,
        my = vs.reduce((s, x) => s + x[1], 0) / vs.length;
      for (const [x, y] of vs) {
        A.push(x - mx);
        B.push(y - my);
      }
    }
    return corr(A, B);
  };
  for (const [name, k] of Object.entries(feats))
    console.log(
      `  212 vs ${name.padEnd(32)} r total ${corr(
        c212,
        v((r) => val(r, k, name)),
      ).toFixed(2)} · dentro de cada persona ${within(
        a,
        (r) => W('fb_use_the_ball_exp')(r),
        (r) => val(r, k, name),
      ).toFixed(2)}`,
    );
  // regresión: 212 ~ pérdidas + conducciones + dispossessed + pases fallados (EF persona/posición)
  const ra = a.map((r) => ({
    ...r,
    y: W('fb_use_the_ball_exp')(r),
    lost: W('possession_lost_exp')(r),
    car: W('carries_exp')(r),
    dis: W('dispossessed_exp')(r),
    pf: N(r.pass_attempts) - N(r.passes_made),
    pa: N(r.pass_attempts),
    mins: N(r.seconds_played) / 60,
  }));
  console.log('  212 ~ pérdidas + conducciones + le quitan + pases fallados + pases intentados + minutos:');
  console.log('   ', fmt(feOls(ra, 'y', ['lost', 'car', 'dis', 'pf', 'pa', 'mins'], (r) => r.grp)));
  // ¿pérdidas = le quitan + pases fallados + ...? ¿212 ⊂ pérdidas?
  const le = ra.filter((r) => r.y <= r.lost).length;
  console.log(
    `  212 ≤ pérdidas en ${le}/${ra.length}; 212 ≤ conducciones en ${ra.filter((r) => r.y <= r.car).length}/${ra.length}; 212 ≤ le quitan en ${ra.filter((r) => r.y <= r.dis).length}/${ra.length}`,
  );
  const lostEq = ra.filter((r) => r.lost === r.dis + r.pf).length;
  console.log(
    `  pérdidas = le quitan + pases fallados en ${lostEq}/${ra.length}; pérdidas − le quitan − pases fallados (media): ${(ra.reduce((x, r) => x + r.lost - r.dis - r.pf, 0) / ra.length).toFixed(2)}`,
  );
  const rest = ra.map((r) => r.lost - r.dis - r.pf);
  console.log(
    `  212 vs (pérdidas − le quitan − pases fallados) r ${corr(
      ra.map((r) => r.y),
      rest,
    ).toFixed(2)}; igual en ${ra.filter((r, i) => r.y === rest[i]).length}/${ra.length}`,
  );
  // suma de calificaciones de pase ≈ pases intentados (comunidad: 175+176+177+182). Aquí sin 177.
  console.log(
    `  175+176+182+207+183+212 vs pases intentados: r ${corr(
      ra.map((r) =>
        ['fb_no_good_option_exp', 'fb_good_option_exp', 'should_have_passed_exp', 'fb_pick_your_pass_exp', 'fb_chose_to_pass_exp', 'fb_use_the_ball_exp'].reduce((x, k) => x + (N(r[k]) ?? 0), 0),
      ),
      ra.map((r) => r.pa),
    ).toFixed(2)}`,
  );
  // relación con resultado y calificación (dentro de cada persona)
  console.log(
    `  212/90 vs calificación (dentro) r ${within(
      a,
      (r) => W('fb_use_the_ball_exp')(r) * r.p90,
      (r) => N(r.rating),
    ).toFixed(2)} · vs puntos r ${within(
      a,
      (r) => W('fb_use_the_ball_exp')(r) * r.p90,
      (r) => pts(r.outcome),
    ).toFixed(2)}`,
  );
  // por persona (sin nombres fuera de la consola)
  const per = new Map();
  for (const r of a) {
    const k = r.person_name + ' (' + r.position.slice(0, 3) + ')';
    const e = per.get(k) ?? { n: 0, y: 0, car: 0, lost: 0, sec: 0 };
    e.n++;
    e.y += W('fb_use_the_ball_exp')(r);
    e.car += W('carries_exp')(r);
    e.lost += W('possession_lost_exp')(r);
    e.sec += N(r.seconds_played);
    per.set(k, e);
  }
  for (const [k, e] of [...per].filter(([, e]) => e.n >= 8).sort((x, y) => y[1].y / y[1].sec - x[1].y / x[1].sec))
    console.log(
      `   ${k.padEnd(30)} 212/90 ${((e.y * 5400) / e.sec).toFixed(2)} · conducciones/90 ${((e.car * 5400) / e.sec).toFixed(1)} · pérdidas/90 ${((e.lost * 5400) / e.sec).toFixed(1)} · n ${e.n}`,
    );

  console.log('\n== B. MVP');
  const byMatch = new Map();
  for (const r of pms) {
    const k = r.club_id + '|' + r.played_at;
    const e = byMatch.get(k) ?? { ours: [], theirs: [], inc: r.incomplete };
    e.ours.push(r);
    byMatch.set(k, e);
  }
  for (const o of opp2) {
    const e = byMatch.get(o.club_id + '|' + o.played_at);
    if (e) e.theirs.push(o);
  }
  let one = 0,
    nM = 0,
    oursMvp = 0,
    expOurs = 0,
    topRated = 0,
    topTied = 0,
    withRating = 0;
  const bins = new Map();
  for (const e of byMatch.values()) {
    if (e.inc || !e.theirs.length) continue;
    nM++;
    const mv = [...e.ours, ...e.theirs].filter((x) => x.is_mom === true || x.is_mom === 1 || x.is_mom === '1');
    if (mv.length === 1) one++;
    const H = e.ours.length + e.theirs.length;
    oursMvp += e.ours.some((x) => x.is_mom === true || x.is_mom == 1) ? 1 : 0;
    expOurs += e.ours.length / H;
    const allP = [...e.ours, ...e.theirs].filter((x) => x.rating != null);
    if (mv.length === 1 && allP.length) {
      withRating++;
      const mx = Math.max(...allP.map((x) => N(x.rating)));
      if (N(mv[0].rating) === mx) {
        topRated++;
        if (allP.filter((x) => N(x.rating) === mx).length > 1) topTied++;
      }
    }
    for (const x of e.ours) {
      const b = bins.get(H) ?? { n: 0, m: 0 };
      b.n++;
      b.m += x.is_mom === true || x.is_mom == 1 ? 1 : 0;
      bins.set(H, b);
    }
  }
  console.log(`  partidos completos con rivales: ${nM}; con exactamente 1 MVP entre los dos equipos: ${one}`);
  console.log(`  MVP nuestro: ${oursMvp} (${((100 * oursMvp) / nM).toFixed(0)} %); si fuera al azar entre los humanos: ${expOurs.toFixed(1)} (${((100 * expOurs) / nM).toFixed(0)} %)`);
  console.log(`  el MVP es el de MAYOR calificación del partido en ${topRated}/${withRating} (empatado con otro en ${topTied})`);
  console.log('  % de MVP de cada jugador nuestro según humanos totales en cancha (y × humanos, que debería ser ~constante si la regla 1/humanos vale):');
  for (const [H, b] of [...bins].sort((x, y) => x[0] - y[0]))
    if (b.n >= 10)
      console.log(
        `   ${H} humanos: ${b.n} registros, MVP ${((100 * b.m) / b.n).toFixed(1)} % · × humanos = ${((b.m / b.n) * H).toFixed(2)} · regla actual daría ${(100 / H).toFixed(1)} % si todos fueran iguales`,
      );
  // Con la calificación puesta: ¿los humanos totales cambian la probabilidad de MVP a igual calificación?
  const mrows = [];
  for (const e of byMatch.values()) {
    if (e.inc || !e.theirs.length) continue;
    const H = e.ours.length + e.theirs.length;
    for (const x of e.ours) if (x.rating != null) mrows.push({ mvp: x.is_mom === true || x.is_mom == 1 ? 1 : 0, rat: N(x.rating), H, inv: 1 / H, grp: x.person_id + '|' + x.club_id });
  }
  console.log('  MVP ~ calificación + 1/humanos (EF persona):', fmt(feOls(mrows, 'mvp', ['rat', 'inv'], (r) => r.grp)));
  console.log('  MVP ~ 1/humanos sola (EF persona):', fmt(feOls(mrows, 'mvp', ['inv'], (r) => r.grp)));

  console.log('\n== C. Farmeo (campo, 45+ min, sin abandonos)');
  const f = field.map((r) => ({
    ...r,
    grp: r.person_id + '|' + r.club_id + '|' + r.position,
    car: W('carries_exp')(r) * r.p90,
    drb: W('dribbles_exp')(r) * r.p90,
    gaa: (N(r.goals) + N(r.assists)) * r.p90,
    sh: N(r.shots) * r.p90,
    pm: N(r.passes_made) * r.p90,
    tk: N(r.tackles_made) * r.p90,
    lost: W('possession_lost_exp')(r) * r.p90,
    ret: N(r.passes_made) > 0 ? W('carries_exp')(r) / N(r.passes_made) : null,
    gf: N(r.goals_for),
    ga: N(r.goals_against),
    mom: r.is_mom ? 1 : 0,
  }));
  console.log('  calificación ~ G+A/90 + tiros/90 + pases/90 + entradas/90 + conducciones/90 + regates/90 + nivel rival:');
  console.log('   ', fmt(feOls(f, 'rat', ['gaa', 'sh', 'pm', 'tk', 'car', 'drb', 'sk'], (r) => r.grp)));
  console.log('  puntos ~ mismo:');
  console.log('   ', fmt(feOls(f, 'pts', ['gaa', 'sh', 'pm', 'tk', 'car', 'drb', 'sk'], (r) => r.grp)));
  console.log('  goles a favor ~ conducciones/90 + regates/90 + nivel:', fmt(feOls(f, 'gf', ['car', 'drb', 'sk'], (r) => r.grp)));
  console.log('  goles en contra ~ conducciones/90 + regates/90 + nivel:', fmt(feOls(f, 'ga', ['car', 'drb', 'sk'], (r) => r.grp)));
  console.log('  pérdidas/90 ~ conducciones/90 + pases/90:', fmt(feOls(f, 'lost', ['car', 'pm'], (r) => r.grp)));
  console.log('  MVP ~ conducciones/90 + G+A/90:', fmt(feOls(f, 'mom', ['car', 'gaa'], (r) => r.grp)));
  const fr = f.filter((r) => r.ret != null);
  console.log(
    '  retención (conducciones por pase) → calificación:',
    fmt(feOls(fr, 'rat', ['ret', 'gaa', 'sk'], (r) => r.grp)),
    '\n   → puntos:',
    fmt(feOls(fr, 'pts', ['ret', 'gaa', 'sk'], (r) => r.grp)),
  );
  // Firma de farmeo por persona: partidos en su tercio alto de conducciones frente al bajo (calificación, G+A, puntos)
  console.log('  Por persona: tercio con MÁS conducciones/90 frente al tercio con MENOS (sus propios partidos):');
  const gp = new Map();
  for (const r of f) {
    const k = r.person_name + ' · ' + clubName.get(r.club_id).slice(0, 8) + ' · ' + r.position.slice(0, 3);
    if (!gp.has(k)) gp.set(k, []);
    gp.get(k).push(r);
  }
  const m = (rs, k) => rs.reduce((x, r) => x + r[k], 0) / rs.length;
  for (const [k, rs] of gp) {
    if (rs.length < 9) continue;
    const s = rs.slice().sort((x, y) => x.car - y.car);
    const t = Math.floor(s.length / 3);
    const lo = s.slice(0, t),
      hi = s.slice(-t);
    console.log(
      `   ${k.padEnd(36)} n ${String(rs.length).padStart(2)} | cond ${m(lo, 'car').toFixed(0)}→${m(hi, 'car').toFixed(0)} | calif ${m(lo, 'rat').toFixed(2)}→${m(hi, 'rat').toFixed(2)} | G+A/90 ${m(lo, 'gaa').toFixed(2)}→${m(hi, 'gaa').toFixed(2)} | pérd/90 ${m(lo, 'lost').toFixed(1)}→${m(hi, 'lost').toFixed(1)} | pts ${m(lo, 'pts').toFixed(2)}→${m(hi, 'pts').toFixed(2)} | humanos ${m(lo, 'own').toFixed(1)}→${m(hi, 'own').toFixed(1)}`,
    );
  }
  // ¿Cambió el comportamiento desde que la fórmula premia conducir (v2.15, 16-nov) o desde que castiga perderla (v2.47, 29-nov)?
  console.log('  Conducciones/90 por persona: antes / después del 29-nov (cuando entró "Cuida el balón"):');
  for (const [k, rs] of gp) {
    const b = rs.filter((r) => r.played_at < '2026-11-29T19:00'),
      d = rs.filter((r) => r.played_at >= '2026-11-29T19:00');
    if (b.length < 5 || d.length < 4) continue;
    console.log(`   ${k.padEnd(36)} ${m(b, 'car').toFixed(1)} (${b.length}) → ${m(d, 'car').toFixed(1)} (${d.length}) · pérdidas/90 ${m(b, 'lost').toFixed(1)} → ${m(d, 'lost').toFixed(1)}`);
  }
}

// ===== Corrección por rival y por humanos, dato por dato =====
{
  // Correcciones por rival y por humanos: qué dicen los datos frente a lo que hace la fórmula.
  const P90 = (k) => (r) => N(r[k]) * r.p90;
  const stats = {
    Calificación: (r) => r.rat,
    'G+A/90': (r) => (N(r.goals) + N(r.assists)) * r.p90,
    'Tiros/90': P90('shots'),
    'Pases/90': P90('passes_made'),
    'Precisión de pase': (r) => (N(r.pass_attempts) ? N(r.passes_made) / N(r.pass_attempts) : null),
    'Entradas/90': P90('tackles_made'),
    'Intercepciones*/90': P90('interceptions_exp'),
    'Recuperaciones*/90': P90('possession_won_exp'),
    'Regates*/90': P90('dribbles_exp'),
    'Conducciones*/90': P90('carries_exp'),
    'Pérdidas*/90': P90('possession_lost_exp'),
    'Filtrados*/90': P90('through_passes_exp'),
  };
  const meanSk = field.reduce((a, r) => a + r.sk, 0) / field.length;
  console.log(`== Nivel medio de los rivales: ${(meanSk * 100).toFixed(0)}. La fórmula multiplica cada dato por (nivel/medio)^0,5 (topes ×0,85–×1,15).`);
  console.log('   Para un rival 100 por encima del medio eso es ×' + ((1 + 1 / meanSk) ** 0.5).toFixed(3) + ', o sea +' + (100 * ((1 + 1 / meanSk) ** 0.5 - 1)).toFixed(1) + ' %.');
  console.log('== Cuánto BAJA de verdad cada dato con un rival 100 más fuerte (mismo jugador, misma posición; EF persona×club×posición, con humanos propios):');
  for (const [k, f] of Object.entries(stats)) {
    const rows = field.map((r) => ({ ...r, y: f(r), grp2: r.grp + '|' + r.position })).filter((r) => r.y != null && isFinite(r.y));
    const mean = rows.reduce((a, r) => a + r.y, 0) / rows.length;
    const o = feOls(rows, 'y', ['sk', 'own'], (r) => r.grp2);
    const [b, se] = o.coef.sk;
    const pct = (100 * b) / mean;
    const el = -(b / mean) * meanSk; // elasticidad implícita (aprox.)
    console.log(
      `   ${k.padEnd(22)} ${b >= 0 ? '+' : ''}${b.toFixed(3)} ±${se.toFixed(3)} por 100 (${pct >= 0 ? '+' : ''}${pct.toFixed(1)} % ± ${((100 * se) / mean).toFixed(1)}) → la corrección justa sería ${el.toFixed(2)} (hoy 0,5)`,
    );
  }
  console.log('\n== Humanos propios: factor actual de la fórmula (promedio del club por tamaño) frente a lo medido dentro de cada persona');
  for (const c of clubs) {
    const rs = field.filter((r) => r.club_id === c.club_id);
    const all = rs.reduce((a, r) => a + r.rat, 0) / rs.length;
    const by = [2, 3, 4, 5]
      .map((h) => {
        const x = rs.filter((r) => r.own === h);
        if (!x.length) return null;
        const raw = x.reduce((a, r) => a + r.rat, 0) / x.length / all;
        const n = new Set(x.map((r) => r.match_id)).size;
        const f = Math.min(1.25, Math.max(0.8, 1 + ((raw - 1) * n) / (n + 5)));
        return `${h}h: ×${f.toFixed(3)} (≈${((f - 1) * all).toFixed(2)} calif.; ${n} pj)`;
      })
      .filter(Boolean);
    const o = feOls(rs, 'rat', ['own', 'sk'], (r) => r.grp);
    const mo = rs.reduce((a, r) => a + r.own, 0) / rs.length;
    console.log(`   ${c.name}: fórmula ${by.join(' · ')}`);
    console.log(`      medido dentro de cada persona: ${o.coef.own[0].toFixed(2)} ± ${o.coef.own[1].toFixed(2)} por humano (media ${mo.toFixed(1)} humanos)`);
  }
}

// ===== Costo de rotar de posición, dato por dato =====
{
  // Costo de rotar por dato: valor del partido ÷ promedio de los DEMÁS en esa posición (como compara la fórmula),
  // dentro de cada persona, fuera de su posición principal frente a dentro. Con nivel rival y humanos.
  const okR = pms.filter((r) => !r.incomplete && N(r.seconds_played) >= 1800 && r.position !== 'goalkeeper' && r.opponent_skill_rating != null);
  const mainOf = new Map();
  {
    const g = new Map();
    for (const r of okR) {
      const k = r.person_id + '|' + r.club_id;
      if (!g.has(k)) g.set(k, {});
      g.get(k)[r.position] = (g.get(k)[r.position] ?? 0) + N(r.seconds_played);
    }
    for (const [k, o] of g) mainOf.set(k, Object.entries(o).sort((a, b) => b[1] - a[1])[0][0]);
  }
  const p90 = (k) => (r) => (N(r[k]) * 5400) / N(r.seconds_played);
  const ratio = (a, b) => (r) => {
    const d = typeof b === 'function' ? b(r) : N(r[b]);
    return d > 0 ? (typeof a === 'function' ? a(r) : N(r[a])) / d : null;
  };
  const M = {
    'Calificación (control)': (r) => N(r.rating),
    'G+A/90': (r) => ((N(r.goals) + N(r.assists)) * 5400) / N(r.seconds_played),
    'Tiros/90': p90('shots'),
    'Regates*/90': p90('dribbles_exp'),
    'Conducciones*/90': p90('carries_exp'),
    'Rival superado*/90': p90('beats_exp'),
    'Faltas recibidas*/90': p90('fouls_won_exp'),
    'Entradas/90': p90('tackles_made'),
    '% entradas': ratio('tackles_made', 'tackle_attempts'),
    'Intercepciones*/90': p90('interceptions_exp'),
    'Recuperaciones*/90': p90('possession_won_exp'),
    'Aéreos*/90': p90('aerial_duels_won_exp'),
    'Precisión de pase': ratio('passes_made', 'pass_attempts'),
    'Pases/90': p90('passes_made'),
    'Filtrados*/90': p90('through_passes_exp'),
    'Pérdidas* por toque': ratio('possession_lost_exp', (r) => N(r.passes_made) + N(r.carries_exp)),
    'Amarra y la pierde* por toque': ratio('fb_use_the_ball_exp', (r) => N(r.passes_made) + N(r.carries_exp)),
  };
  const groups = {
    'Calificación (control)': 'control',
    'G+A/90': 'ataque',
    'Tiros/90': 'ataque',
    'Regates*/90': 'ataque',
    'Conducciones*/90': 'ataque',
    'Rival superado*/90': 'ataque',
    'Faltas recibidas*/90': 'ataque',
    'Entradas/90': 'defensa',
    '% entradas': 'defensa',
    'Intercepciones*/90': 'defensa',
    'Recuperaciones*/90': 'defensa',
    'Aéreos*/90': 'defensa',
    'Precisión de pase': 'pase',
    'Pases/90': 'pase',
    'Filtrados*/90': 'pase',
    'Pérdidas* por toque': 'cuida',
    'Amarra y la pierde* por toque': 'cuida',
  };
  console.log(`registros: ${okR.length}; fuera de su posición: ${okR.filter((r) => r.position !== mainOf.get(r.person_id + '|' + r.club_id)).length}`);
  for (const [name, f] of Object.entries(M)) {
    const vals = okR.map((r) => ({ r, v: f(r) })).filter((x) => x.v != null && isFinite(x.v));
    // promedio por club y posición excluyendo a la persona
    const rows = vals
      .map(({ r, v }) => {
        const peers = vals.filter((x) => x.r.club_id === r.club_id && x.r.position === r.position && x.r.person_id !== r.person_id);
        const m = peers.length ? peers.reduce((a, x) => a + x.v, 0) / peers.length : null;
        return m
          ? { rel: v / m, off: r.position !== mainOf.get(r.person_id + '|' + r.club_id) ? 1 : 0, sk: N(r.opponent_skill_rating) / 100, own: N(r.team_size), grp: r.person_id + '|' + r.club_id }
          : null;
      })
      .filter(Boolean);
    const o = feOls(rows, 'rel', ['off', 'sk', 'own'], (r) => r.grp);
    const [b, se] = o.coef.off;
    console.log(`  [${groups[name]}] ${name.padEnd(30)} fuera de su posición: ${b >= 0 ? '+' : ''}${(100 * b).toFixed(1)} % ± ${(100 * se).toFixed(1)} (t ${(b / se).toFixed(1)})`);
  }
}

// ===== Amarrar el balón: ¿perjudica al equipo? =====
{
  // 212: pruebas de consistencia. Amarrar: ¿perjudica al equipo? (se pega tras el prefijo de r50-stats)
  const W = (k) => (r) => N(r[k]) ?? 0;
  const recs = pms.filter((r) => !r.incomplete && N(r.seconds_played) >= 600);
  console.log('== 212: predicciones si fuera "perdió el balón después de conducir"');
  const z = (f) => recs.filter(f).length;
  console.log(`  registros: ${recs.length}`);
  console.log(`  sin conducciones (0): ${z((r) => W('carries_exp')(r) === 0)}; de esos con 212 > 0: ${z((r) => W('carries_exp')(r) === 0 && W('fb_use_the_ball_exp')(r) > 0)}`);
  console.log(`  sin pérdidas (0): ${z((r) => W('possession_lost_exp')(r) === 0)}; de esos con 212 > 0: ${z((r) => W('possession_lost_exp')(r) === 0 && W('fb_use_the_ball_exp')(r) > 0)}`);
  console.log(`  212 > pérdidas: ${z((r) => W('fb_use_the_ball_exp')(r) > W('possession_lost_exp')(r))}; 212 > conducciones: ${z((r) => W('fb_use_the_ball_exp')(r) > W('carries_exp')(r))}`);
  const pf = (r) => N(r.pass_attempts) - N(r.passes_made);
  console.log(
    `  pérdidas que NO son pases fallados (pérdidas − pases fallados, si > 0): media ${(recs.reduce((a, r) => a + Math.max(0, W('possession_lost_exp')(r) - pf(r)), 0) / recs.length).toFixed(2)}; 212 medio ${(recs.reduce((a, r) => a + W('fb_use_the_ball_exp')(r), 0) / recs.length).toFixed(2)}`,
  );
  console.log(`  212 ≤ max(0, pérdidas − pases fallados): ${z((r) => W('fb_use_the_ball_exp')(r) <= Math.max(0, W('possession_lost_exp')(r) - pf(r)))}/${recs.length}`);
  console.log(`  212 / pérdidas (total): ${(recs.reduce((a, r) => a + W('fb_use_the_ball_exp')(r), 0) / recs.reduce((a, r) => a + W('possession_lost_exp')(r), 0)).toFixed(2)}`);
  // ¿Qué otros contadores ≤? (para descartar alternativas: "pase" vs "conducción")
  for (const k of ['pass_attempts', 'passes_made', 'dribbles_exp', 'beats_exp', 'fb_chose_to_pass_exp', 'dispossessed_exp', 'shots'])
    console.log(`  212 ≤ ${k}: ${z((r) => W('fb_use_the_ball_exp')(r) <= W(k)(r))}/${recs.length}`);
  // arquero / defensas
  console.log(`  arqueros: 212 total ${pms.filter((r) => r.position === 'goalkeeper').reduce((a, r) => a + W('fb_use_the_ball_exp')(r), 0)}`);

  console.log('\n== Amarrar el balón: ¿perjudica al equipo? (campo, 45+ min, sin abandonos; cada uno contra sí mismo)');
  const f = field
    .map((r) => {
      const touch = N(r.passes_made) + W('carries_exp')(r);
      return {
        ...r,
        grp: r.person_id + '|' + r.club_id + '|' + r.position,
        ret: N(r.pass_attempts) > 0 ? W('carries_exp')(r) / N(r.pass_attempts) : null,
        lostT: touch > 0 ? W('possession_lost_exp')(r) / touch : null,
        u212: W('fb_use_the_ball_exp')(r) * r.p90,
        car: W('carries_exp')(r) * r.p90,
        gaa: (N(r.goals) + N(r.assists)) * r.p90,
        gf: N(r.goals_for),
        ga: N(r.goals_against),
      };
    })
    .filter((r) => r.ret != null && r.lostT != null);
  for (const y of ['pts', 'gf', 'ga']) {
    console.log(`  ${y} ~ retención (conducciones por pase) + nivel rival: ${fmt(feOls(f, y, ['ret', 'sk'], (r) => r.grp))}`);
    console.log(`  ${y} ~ "Use the ball" (212)/90 + nivel rival: ${fmt(feOls(f, y, ['u212', 'sk'], (r) => r.grp))}`);
    console.log(`  ${y} ~ pérdidas por toque + nivel rival: ${fmt(feOls(f, y, ['lostT', 'sk'], (r) => r.grp))}`);
  }
  console.log('\n  Por jugador: partidos en que retiene MÁS que su mitad habitual frente a MENOS (mediana propia):');
  const gp = new Map();
  for (const r of f) {
    const k = r.person_name + ' · ' + clubName.get(r.club_id).slice(0, 9) + ' · ' + r.position.slice(0, 3);
    if (!gp.has(k)) gp.set(k, []);
    gp.get(k).push(r);
  }
  const m = (rs, k) => rs.reduce((x, r) => x + r[k], 0) / (rs.length || 1);
  for (const [k, rs] of gp) {
    if (rs.length < 10) continue;
    const med = rs.map((r) => r.ret).sort((a, b) => a - b)[Math.floor(rs.length / 2)];
    const hi = rs.filter((r) => r.ret > med),
      lo = rs.filter((r) => r.ret <= med);
    // diferencia de puntos ajustada por nivel rival: residuo de puntos frente a nivel
    const o = feOls(
      rs.map((r) => ({ ...r, hi: r.ret > med ? 1 : 0, g: 1 })),
      'pts',
      ['hi', 'sk'],
      () => 1,
    );
    console.log(
      `   ${k.padEnd(34)} n ${String(rs.length).padStart(2)} | cond. por pase ${m(lo, 'ret').toFixed(2)}→${m(hi, 'ret').toFixed(2)} | pérd./toque ${(100 * m(lo, 'lostT')).toFixed(1)}%→${(100 * m(hi, 'lostT')).toFixed(1)}% | 212/90 ${m(lo, 'u212').toFixed(1)}→${m(hi, 'u212').toFixed(1)} | pts ${m(lo, 'pts').toFixed(2)}→${m(hi, 'pts').toFixed(2)} | goles en contra ${m(lo, 'ga').toFixed(2)}→${m(hi, 'ga').toFixed(2)} | ajustado por rival: ${o.coef.hi[0] >= 0 ? '+' : ''}${o.coef.hi[0].toFixed(2)} ± ${o.coef.hi[1].toFixed(2)} pts`,
    );
  }
  console.log('\n  Por jugador: retención media y pérdidas frente a los de su misma posición (todos los partidos):');
  for (const [k, rs] of gp) {
    if (rs.length < 10) continue;
    console.log(`   ${k.padEnd(34)} cond. por pase ${m(rs, 'ret').toFixed(2)} · pérdidas por toque ${(100 * m(rs, 'lostT')).toFixed(1)} % · 212/90 ${m(rs, 'u212').toFixed(1)}`);
  }
}

// ===== "Defensa invisible" (¿el rival juega peor cuando X es medio?) =====
{
  // "Defensa invisible" (repetir a los 50): ¿el rival juega peor cuando X es medio? OLS a nivel de partido.

  for (const c of clubs) {
    const ms = matches.filter((m) => m.club_id === c.club_id);
    const rowsM = [];
    for (const m of ms) {
      const ours = pms.filter((r) => r.match_id === m.match_id && r.club_id === c.club_id);
      if (!ours.length || ours.some((r) => r.incomplete)) continue;
      const theirs = opp.filter((o) => o.club_id === c.club_id && o.played_at === m.played_at);
      const sec = theirs.reduce((a, o) => a + N(o.seconds_played), 0);
      if (!sec) continue;
      const per90h = (k) => theirs.reduce((a, o) => a + N(o[k]), 0) / (sec / 5400);
      const pmask = {};
      for (const r of ours) if (r.position === 'midfielder') pmask[r.person_name] = 1;
      rowsM.push({
        ga: N(m.goals_against),
        sh: per90h('shots'),
        thr: per90h('through_passes_exp'),
        pp: (() => {
          const a = theirs.reduce((x, o) => x + N(o.pass_attempts), 0);
          return a ? theirs.reduce((x, o) => x + N(o.passes_made), 0) / a : 0;
        })(),
        sk: N(m.opponent_skill_rating) / 100,
        own: N(ours[0].team_size),
        oppH: N(m.opponent_humans),
        po: m.match_type === 'playoffMatch' ? 1 : 0,
        mids: pmask,
      });
    }
    const names = [...new Set(rowsM.flatMap((r) => Object.keys(r.mids)))];
    console.log(`\n== ${c.name}: ${rowsM.length} partidos completos con rivales`);
    for (const n of names) {
      const rs = rowsM.map((r) => ({ ...r, mid: r.mids[n] ? 1 : 0 }));
      const k = rs.filter((r) => r.mid).length;
      if (k < 8 || rs.length - k < 8) {
        console.log(`   ${n}: de medio ${k}, sin él de medio ${rs.length - k} (muy pocos para comparar)`);
        continue;
      }
      for (const y of ['ga', 'sh', 'thr', 'pp']) {
        const o = feOls(rs, y, ['mid', 'sk', 'own', 'oppH', 'po'], () => 'all');
        const [b, se] = o.coef.mid;
        console.log(`   ${n} (${k} de medio / ${rs.length - k} no) ${y}: ${b >= 0 ? '+' : ''}${b.toFixed(2)} ±${se.toFixed(2)} (t ${(b / se).toFixed(1)})`);
      }
    }
  }
}
