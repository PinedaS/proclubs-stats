// Plan de equipo*: instalaciones y enfoque defensivo a partir de la alineación.
// Cálculo sin DOM. Los pesos y pasos de línea son parámetros DECIDIDOS, no efectos medidos.
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { FACILITIES } from './facilities.js?v=__V__';

const LINES = { goalkeeper: 'GK', defender: 'DEF', midfielder: 'MID', forward: 'FWD' };

// Punto de partida: lo más usado en las tácticas públicas con 2 a 4 humanos y defensa de la IA.
export const LINE_BASE = 45;
export const LINE_STEP = 5;
const GAP_MIN = 10; // actuaciones por lado para comparar a los elegidos con los rivales

// Una diferencia clara pero mínima no cambia nada: además de distinguirse, debe llegar al 5 %.
const MIN_GAP = 0.05;

// Peso de cada atributo por puesto, en porcentaje: tabla de la media de FIFA 18 (fifauteam.com), la
// última completa que se encontró. EA no publica la actual. Es mejor base que pesos inventados.
const WEIGHTS = {
  gk: { gkDiving: 21, gkHandling: 21, gkPositioning: 21, gkReflexes: 21, reactions: 11, gkKicking: 5 },
  cb: { standTackle: 17, defAware: 14, interceptions: 13, headingAcc: 10, slideTackle: 10, strength: 10, aggression: 7, shortPass: 5, reactions: 5, ballControl: 4, jumping: 3, sprintSpeed: 2 },
  fb: { slideTackle: 14, interceptions: 12, standTackle: 11, crossing: 9, defAware: 8, stamina: 8, reactions: 8, shortPass: 7, ballControl: 7, sprintSpeed: 7, acceleration: 5, headingAcc: 4 },
  wb: { crossing: 12, interceptions: 12, slideTackle: 11, shortPass: 10, stamina: 10, standTackle: 8, ballControl: 8, reactions: 8, defAware: 7, sprintSpeed: 6, dribbling: 4, acceleration: 4 },
  cdm: { shortPass: 14, interceptions: 14, standTackle: 12, ballControl: 10, longPass: 10, defAware: 9, reactions: 7, stamina: 6, slideTackle: 5, aggression: 5, strength: 4, vision: 4 },
  cm: { shortPass: 17, ballControl: 14, longPass: 13, vision: 13, reactions: 8, dribbling: 7, stamina: 6, attPosition: 6, standTackle: 5, interceptions: 5, longShots: 4, finishing: 2 },
  cam: { shortPass: 16, ballControl: 15, vision: 14, dribbling: 13, attPosition: 9, finishing: 7, reactions: 7, longShots: 5, longPass: 4, acceleration: 4, sprintSpeed: 3, agility: 3 },
  wm: { dribbling: 15, ballControl: 13, shortPass: 11, crossing: 10, attPosition: 8, acceleration: 7, reactions: 7, vision: 7, finishing: 6, sprintSpeed: 6, longPass: 5, stamina: 5 },
  wing: { dribbling: 16, ballControl: 14, finishing: 10, crossing: 9, shortPass: 9, attPosition: 9, acceleration: 7, reactions: 7, sprintSpeed: 6, vision: 6, longShots: 4, agility: 3 },
  st: {
    finishing: 18,
    attPosition: 13,
    headingAcc: 10,
    ballControl: 10,
    shotPower: 10,
    reactions: 8,
    dribbling: 7,
    shortPass: 5,
    strength: 5,
    sprintSpeed: 5,
    acceleration: 4,
    longShots: 3,
    volleys: 2,
  },
};
// La media casi no cuenta la velocidad de un central, pero la IA la necesita para cubrir la espalda.
const DEF_PACE = { sprintSpeed: 10, acceleration: 6 };
// Con la línea atrasada, la defensa de la IA necesita más juego aéreo y fuerza cerca del área.
const LINE_NEEDS = { '-1': ['headingAcc', 'jumping', 'strength'] };
const LINE_NEED_BONUS = 5;
// Un arquero es una sola persona, pero interviene en todos los tiros a puerta.
const LINE_WEIGHT = { GK: 2, DEF: 1, MID: 0.8, FWD: 0.8 };
// Un humano toca más el balón que un compañero de la IA: hace la gran mayoría de los goles.
const HUMAN_WEIGHT = 1.5;

const field = (key) => (r) => (r[key] == null ? null : Number(r[key]));
const total =
  (...keys) =>
  (r) =>
    keys.some((k) => r[k] == null) ? null : keys.reduce((a, k) => a + Number(r[k]), 0);
const per90 = (r) => Number(r.seconds_played) / 5400;

// Solo los datos que se relacionaron con los goles en los dos clubes medidos (2026-12-21), con el
// nivel del rival y los humanos descontados. Se dejaron fuera, por no relacionarse, los duelos
// aéreos, los rivales superados, las pérdidas y el acierto en entradas.
const HUMAN_GAPS = [
  { key: 'pass', label: 'acierto en pases', num: field('passes_made'), den: field('pass_attempts'), attrs: ['shortPass', 'longPass', 'vision'] },
  { key: 'shot', label: 'goles por tiro', num: field('goals'), den: field('shots'), attrs: ['finishing', 'shotPower'] },
  { key: 'ownThird', label: 'recuperaciones en zona defensiva*', perGame: true, num: field('possession_won_def_exp'), den: per90, attrs: ['interceptions', 'defAware', 'standTackle'] },
];

// Datos que acompañan la altura, pero no la mueven (2026-12-21): solo la mueve la formación. Las
// recuperaciones arriba dependen de cómo juega hoy el equipo y no se relacionaron con los goles
// recibidos. Los tiros desde el área y los filtrados del rival sí, pero no hay con qué compararlos:
// contra el ataque propio, un club que remata de lejos bajaría la línea por su forma de atacar.
const HIGH_RECOVERY = { num: total('possession_won_mid_exp', 'possession_won_att_exp'), den: per90 };
const BOX = { num: total('box_shots_on_exp', 'box_shots_off_exp'), den: total('box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp') };
const THROUGH = { num: field('through_passes_exp'), den: field('pass_attempts') };

// Franjas de altura de cada enfoque (de FC 25; EA no las ha confirmado para FC 27).
const approachOf = (line) => (line <= 30 ? 'Deep' : line <= 60 ? 'Balanced' : 'High');

/** Puestos de la formación que cubre la IA y los humanos, por línea. */
export function coverage(formation, placed) {
  return Object.fromEntries(
    formation.lines.map(({ id, cap }) => {
      const mine = placed.filter((p) => p.position === id);
      const taken = mine.map((p) => p.profile).filter(Boolean);
      const profiles = formation.profiles.filter((s) => s.line === id).flatMap((s) => Array(s.cap).fill(s.id));
      for (const profile of taken) if (profiles.includes(profile)) profiles.splice(profiles.indexOf(profile), 1);
      return [LINES[id], { cap, humans: mine.length, ai: cap - mine.length, aiProfiles: profiles.slice(0, cap - mine.length), humanProfiles: taken }];
    }),
  );
}

const NUMBER = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco'];

/**
 * Hasta dos puntos a favor y dos en contra de una formación, según sus puestos. Es lógica de
 * fútbol, no medida: explica la elección y no mueve la línea. Van de mayor a menor importancia.
 */
export function formationTradeoffs(formation) {
  const count = (...profiles) => formation.slots.filter((s) => profiles.includes(s.profile)).length;
  const back = formation.defenders;
  const pivots = count('cdm');
  const front = count('st', 'wing');
  const wingers = count('wing') > 0;
  const perSide = count('fb', 'wb', 'wm', 'wing') / 2;
  const middle = count('cdm', 'cm', 'cam');
  const pick = (rules) =>
    rules
      .filter(([on]) => on)
      .slice(0, 2)
      .map(([, text]) => text);
  return {
    pros: pick([
      [back === 5, 'Los cinco defensas cubren mejor el área y las bandas.'],
      [pivots >= 2, 'Los dos pivotes protegen a los centrales.'],
      [pivots === 1, 'El pivote protege a los centrales.'],
      [front >= 3 && back < 5, `Con ${NUMBER[front]} arriba se presiona mejor la salida del rival.`],
      [perSide >= 2 && !wingers, 'Hay dos jugadores por banda para cubrir y atacar los costados.'],
      [middle >= 4, 'Hay mucha gente por el centro para tocar en corto.'],
      [front === 2, 'Los dos delanteros se apoyan cerca del área.'],
    ]),
    cons: pick([
      [pivots === 0, 'Sin pivote, el espacio delante de los centrales queda más expuesto.'],
      [back === 5, 'Con cinco atrás hay menos gente para presionar arriba.'],
      [back === 3, 'Si los carrileros suben, queda espacio a los lados de los tres centrales.'],
      [back === 4 && perSide < 2, 'Hay un solo jugador por banda: los costados quedan más expuestos.'],
      [front === 1, 'El delantero queda solo para presionar la salida del rival.'],
      [front >= 3, `Con ${NUMBER[front]} arriba quedan menos para defender en el medio.`],
      [middle <= 2, 'Con dos por el centro, el rival puede tener más gente en el medio.'],
      [back === 4 && wingers, 'Si los extremos no bajan, los laterales quedan solos en su banda.'],
    ]),
  };
}

// Qué se gana y qué se arriesga con la línea sugerida, frente al punto de partida.
const LINE_TRADEOFFS = {
  0: { gain: 'Equilibra la presión y el cuidado de la espalda.', risk: 'Puede quedarse corta si el rival juega muy directo o toca con calma.' },
  '-1': { gain: 'Cuida la espalda y da tiempo a la defensa para acomodarse.', risk: 'El rival llega con el balón más cerca del área.' },
};

/**
 * Enfoque y línea para empezar el partido, y qué cambiar según lo que se vea en la cancha.
 * La altura sale de la formación. Los datos de los elegidos y de los rivales ya enfrentados solo
 * informan. No usa el nivel del próximo rival, que no se conoce antes de jugar.
 */
export function defensivePlan(formation, timeline, rivals, placed) {
  const [games, faced] = fairGames(timeline, rivals);
  const chosen = compareByLine(games, faced, HIGH_RECOVERY, (t) => placed.some((p) => p.personId === t.person_id && p.position === t.position));
  const box = compareByLine(games, faced, BOX);
  const through = compareByLine(games, faced, THROUGH);
  const factors = [
    {
      key: 'recovery',
      label: 'Recuperaciones arriba*',
      data: chosen,
      text: 'En zona media y de ataque, por jugador y por 90 min.',
    },
    {
      key: 'box',
      label: 'Tiros desde el área*',
      percent: true,
      data: box,
      text: 'Parte de los tiros.',
    },
    {
      key: 'through',
      label: 'Pases filtrados*',
      percent: true,
      data: through,
      text: 'Parte de los pases.',
    },
  ].filter((f) => f.data);
  const shape = [];
  if (formation.defenders === 5) shape.push({ by: -LINE_STEP, text: 'cinco atrás' });
  if (!formation.slots.some((s) => s.profile === 'cdm')) shape.push({ by: -LINE_STEP, text: 'sin pivote' });
  const line = LINE_BASE + shape.reduce((a, s) => a + s.by, 0);
  return {
    approach: approachOf(line),
    line,
    factors,
    shape,
    tradeoffs: LINE_TRADEOFFS[Math.sign(line - LINE_BASE)],
    changes: [
      { line: line - LINE_STEP, when: 'Si les entran con pases a la espalda' },
      { line: line + LINE_STEP, when: 'Si el rival toca cómodo y no recuperan' },
    ],
  };
}

/** Partidos completos propios y los rivales de esos mismos partidos. */
function fairGames(timeline, rivals) {
  const games = timeline.filter((t) => !t.incomplete);
  const dates = new Set(games.map((t) => t.played_at));
  return [games, rivals.filter((t) => dates.has(t.played_at))];
}

const ratio = (rows, { num, den }) => {
  const valid = rows.map((r) => [num(r), den(r)]).filter(([a, b]) => a != null && b > 0);
  const all = valid.reduce((a, [, b]) => a + b, 0);
  if (!all) return null;
  const p = valid.reduce((a, [v]) => a + v, 0) / all;
  // El error se calcula por actuación: los intentos de un mismo partido no son independientes.
  return { p, all, n: valid.length, se: Math.sqrt(valid.reduce((a, [v, b]) => a + (v - p * b) ** 2, 0)) / all };
};

/**
 * Humanos propios contra rivales, línea por línea, con el peso de cada línea propia.
 * `sign`: 1 o −1 si la diferencia supera dos errores y MIN_GAP; 0 si no. null sin muestra.
 * @param {(row: any) => boolean} [keep]
 */
function compareByLine(own, rivals, metric, keep = () => true) {
  let all = 0;
  let mineSum = 0;
  let refSum = 0;
  let variance = 0;
  let n = 0;
  for (const line of ['defender', 'midfielder', 'forward']) {
    const mine = ratio(
      own.filter((t) => t.position === line && Number(t.seconds_played) > 0 && keep(t)),
      metric,
    );
    const theirs = ratio(
      rivals.filter((t) => t.position === line && Number(t.seconds_played) > 0),
      metric,
    );
    if (!mine || !theirs || mine.n < GAP_MIN || theirs.n < GAP_MIN) continue;
    all += mine.all;
    mineSum += mine.p * mine.all;
    refSum += theirs.p * mine.all;
    variance += mine.all ** 2 * (mine.se ** 2 + theirs.se ** 2);
    n += mine.n;
  }
  if (!all) return null;
  const diff = (mineSum - refSum) / all;
  return { own: mineSum / all, ref: refSum / all, n, sign: Math.abs(diff) > (2 * Math.sqrt(variance)) / all && Math.abs(diff) >= (MIN_GAP * refSum) / all ? Math.sign(diff) : 0 };
}

/** Elegidos contra humanos rivales en las mismas líneas. `weak`: claramente por debajo. */
export function humanGaps(timeline, rivals, placed) {
  const [games, faced] = fairGames(timeline, rivals);
  return HUMAN_GAPS.flatMap((m) => {
    const data = compareByLine(games, faced, m, (t) => placed.some((p) => p.personId === t.person_id && p.position === t.position));
    return data ? [{ ...m, ...data, weak: data.sign === -1 }] : [];
  });
}

/** Si alguna instalación elegida para los humanos mejora ese dato flojo. */
export const reinforces = (picks, gap) => picks.some((o) => !o.f.line && gap.attrs.some((a) => a in o.boosts));

/**
 * Mejor combinación de instalaciones dentro del presupuesto (mochila con un nivel por instalación).
 * Valor = suma, por cada puesto que la recibe, de puntos de atributo × peso del atributo en ese
 * puesto. A los humanos solo se les refuerza lo que hacen claramente peor que los rivales.
 */
export function facilityPlan(cover, gaps, budget, line = LINE_BASE) {
  const needs = LINE_NEEDS[Math.sign(line - LINE_BASE)] ?? [];
  const humans = Object.entries(cover).flatMap(([id, c]) => (id === 'GK' ? [] : c.humanProfiles));
  const weak = gaps.filter((g) => g.weak);
  const players = (f) => (f.line ? cover[f.line].aiProfiles : humans);
  const weight = (f, profile, attr) => {
    if (!f.line) return weak.some((g) => g.attrs.includes(attr)) ? (WEIGHTS[profile][attr] ?? 0) * HUMAN_WEIGHT : 0;
    const extra = f.line === 'DEF' ? (DEF_PACE[attr] ?? 0) + (needs.includes(attr) ? LINE_NEED_BONUS : 0) : 0;
    return ((WEIGHTS[profile][attr] ?? 0) + extra) * LINE_WEIGHT[f.line];
  };
  const worth = (f, boosts) => players(f).reduce((a, profile) => a + Object.entries(boosts).reduce((b, [attr, by]) => b + by * weight(f, profile, attr), 0), 0);
  const unit = 100000;
  const size = Math.floor(budget / unit);
  let best = Array.from({ length: size + 1 }, () => ({ value: 0, picks: [] }));
  for (const f of FACILITIES) {
    if (!players(f).length) continue;
    const options = f.levels.map(([cost, boosts], i) => ({ f, level: i + 1, cost, boosts, value: worth(f, boosts) })).filter((o) => o.value > 0);
    if (!options.length) continue;
    best = best.map((current, room) => {
      let top = current;
      for (const o of options) {
        const left = room - o.cost / unit;
        if (left < 0) continue;
        const value = best[left].value + o.value;
        if (value > top.value) top = { value, picks: [...best[left].picks, o] };
      }
      return top;
    });
  }
  const picks = best[size].picks.map((o) => ({
    ...o,
    fitsLine: o.f.line === 'DEF' && needs.some((a) => a in o.boosts),
    players: players(o.f).length,
    gap: o.f.line ? null : weak.find((g) => g.attrs.some((a) => a in o.boosts)),
  }));
  return { picks: picks.sort((a, b) => b.value - a.value), spent: picks.reduce((a, o) => a + o.cost, 0) };
}
