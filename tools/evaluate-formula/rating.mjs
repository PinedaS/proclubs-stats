// ¿La calificación de EA trata igual a quien ataca y a quien defiende? Relación por posición con
// goles + asistencias, acciones defensivas y goles recibidos por el equipo. Para measure.mjs.
import { POS_LABEL } from '../../dashboard/calc.js';
import { feOls } from './ols.mjs';

export const RATING_MIN_ROWS = 40;
const FINISHING_MIN_GAMES = 15;
const MIN_SECONDS = 45 * 60;
const FACTORS = [
  ['ga', 'gol o asistencia'],
  ['defense', 'acción defensiva*'],
  ['against', 'gol recibido por el equipo'],
];
const CONTROLS = ['passes', 'missed', 'lost'];
const value = (v) => Number(v ?? 0);
const matchKey = (r) => JSON.stringify([String(r.club_id), Date.parse(r.played_at), r.match_type]);

function sample(row, against, person, match) {
  return {
    match,
    person,
    position: row.position,
    rating: Number(row.rating),
    ga: value(row.goals) + value(row.assists),
    defense: value(row.tackles_made) + value(row.interceptions_exp) + value(row.possession_won_exp),
    against: value(against),
    passes: value(row.passes_made),
    missed: value(row.pass_attempts) - value(row.passes_made),
    lost: value(row.possession_lost_exp),
  };
}

function association(rows) {
  if (rows.length < RATING_MIN_ROWS) return null;
  const keys = [...FACTORS.map(([key]) => key), ...CONTROLS].filter((key) => rows.some((row) => row[key] !== rows[0][key]));
  const { coef, n, clusters } = feOls(
    rows,
    'rating',
    keys,
    (row) => row.person,
    (row) => row.match,
  );
  return { n, matches: clusters, coef };
}

/** Los rivales no traen identidad: se comparan entre sí. Los nuestros, cada uno consigo mismo. */
export function ratingBias({ matches, pms, opp = [] }) {
  const incomplete = new Set(pms.filter((row) => row.incomplete !== false).map(matchKey));
  const games = Map.groupBy(matches, matchKey);
  const samples = (rows, against, person) =>
    rows.flatMap((row) => {
      const key = matchKey(row);
      const found = games.get(key) ?? [];
      if (found.length !== 1 || found[0].winner_by_dnf !== false || incomplete.has(key) || row.rating == null || !(Number(row.seconds_played) >= MIN_SECONDS)) return [];
      return [sample(row, found[0][against], person(row), key)];
    });
  const sides = {
    'Los nuestros, cada uno consigo mismo': samples(pms, 'goals_against', (row) => JSON.stringify([row.club_id, row.person_id])),
    Rivales: samples(opp, 'goals_for', () => 'rivales'),
  };
  return Object.entries(sides).map(([side, rows]) => ({
    side,
    positions: Object.keys(POS_LABEL)
      .filter((position) => position !== 'goalkeeper')
      .map((position) => {
        const own = rows.filter((row) => row.position === position);
        const defenders = Map.groupBy(own, (row) => row.match);
        return { position, rows: own.length, alone: position === 'defender' ? own.filter((row) => defenders.get(row.match).length === 1).length : null, fit: association(own) };
      }),
  }));
}

export function printRatingBias(report) {
  console.log('\n  Qué mueve la calificación de EA en cada posición (cambio por unidad, con pases y pérdidas como control)');
  for (const { side, positions } of report) {
    console.log(`    ${side}`);
    for (const { position, rows, alone, fit } of positions) {
      const size = `${rows} actuaciones${alone == null ? '' : `, ${alone} como único defensa humano`}`;
      const text = fit
        ? FACTORS.filter(([key]) => fit.coef[key])
            .map(([key, label]) => `${label} ${fit.coef[key][0].toFixed(2)} ± ${fit.coef[key][1].toFixed(2)}`)
            .join(' · ')
        : `hacen falta ${RATING_MIN_ROWS}`;
      console.log(`      ${POS_LABEL[position]} (${size}): ${text}`);
    }
  }
}

const FINISHING_CONTROLS = ['shots', 'goals', 'passes', 'through', 'defense', 'lost'];

/**
 * Cuánto cambia la calificación cuando los compañeros marcan más o menos de lo que suelen con sus tiros.
 * EA no da ocasiones creadas ni quién dio el pase: la puntería de cada compañero es su conversión en el club.
 */
export function finishingLuck({ matches, pms }) {
  const valid = new Map(matches.filter((m) => m.winner_by_dnf === false).map((m) => [JSON.stringify([String(m.club_id), String(m.match_id)]), m]));
  const gameKey = (row) => JSON.stringify([String(row.club_id), String(row.match_id)]);
  const personKey = (row) => JSON.stringify([String(row.club_id), row.person_id]);
  const played = pms.filter((row) => row.incomplete === false && row.rating != null && Number(row.seconds_played) >= MIN_SECONDS && valid.has(gameKey(row)));
  const total = (rows, key) => rows.reduce((sum, row) => sum + value(row[key]), 0);
  const conversion = new Map([...Map.groupBy(played, personKey)].map(([key, rows]) => [key, total(rows, 'goals') / Math.max(1, total(rows, 'shots'))]));
  const rows = [...Map.groupBy(played, gameKey)].flatMap(([match, game]) =>
    game.flatMap((row) => {
      const others = game.filter((other) => other.person_id !== row.person_id);
      if (!others.length) return [];
      return [
        {
          ...sample(row, 0, personKey(row), match),
          club: String(row.club_id),
          name: row.person_name,
          goals: value(row.goals),
          through: value(row.through_passes_exp),
          shots: total(others, 'shots'),
          luck: others.reduce((sum, other) => sum + value(other.goals) - value(other.shots) * conversion.get(personKey(other)), 0),
        },
      ];
    }),
  );
  const positions = Object.keys(POS_LABEL).flatMap((position) => {
    const own = rows.filter((row) => row.position === position);
    if (own.length < RATING_MIN_ROWS || own.every((row) => row.luck === own[0].luck)) return [];
    const keys = ['luck', ...FINISHING_CONTROLS].filter((key) => own.some((row) => row[key] !== own[0][key]));
    const { coef } = feOls(
      own,
      'rating',
      keys,
      (row) => row.person,
      (row) => row.match,
    );
    return [{ position, n: own.length, luck: coef.luck }];
  });
  const slope = new Map(positions.map(({ position, luck }) => [position, luck[0]]));
  // Una posición sin estimación no se cuenta como efecto cero.
  const measured = rows.filter((row) => slope.has(row.position));
  const people = [...Map.groupBy(measured, (row) => row.person).values()].map((own) => {
    const effects = own.map((row) => row.luck * slope.get(row.position));
    return { club: own[0].club, name: own[0].name, n: own.length, effect: effects.reduce((sum, effect) => sum + effect, 0) / own.length, worst: Math.min(...effects) };
  });
  return { positions, people };
}

export function printFinishingLuck({ positions, people }, clubs) {
  console.log('\n  Puntería de los compañeros y calificación propia (por cada gol de más o de menos frente a su conversión habitual)');
  for (const { position, n, luck } of positions) console.log(`    ${POS_LABEL[position]} (${n} actuaciones): ${luck[0].toFixed(2)} ± ${luck[1].toFixed(2)}`);
  for (const [club, own] of Map.groupBy(people, (person) => person.club)) {
    console.log(`    ${clubs.find((c) => String(c.club_id) === club)?.name ?? club} · efecto en su calificación media (peor partido)`);
    for (const { name, n, effect, worst } of own.filter((person) => person.n >= FINISHING_MIN_GAMES)) console.log(`      ${name} (${n} PJ): ${effect.toFixed(2)} (${worst.toFixed(2)})`);
  }
}
