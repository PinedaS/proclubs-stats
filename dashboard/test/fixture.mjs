// Datos de prueba INVENTADOS (el repo es público: nada de jugadores ni partidos reales).
// Deterministas (semilla fija) y con efectos conocidos para comprobar las regresiones:
//  - cada humano propio de más baja la calificación RATING_PER_HUMAN;
//  - cada 100 de nivel del rival por encima del nuestro (CLUB_SKILL) la baja RATING_PER_100_SKILL;
//  - "Jugador A" rinde mejor que el resto (+0,8 de calificación, más goles y pases).

export const RATING_PER_HUMAN = -0.3;
export const RATING_PER_100_SKILL = -0.4;
export const CLUB_SKILL = 1600;

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function rng(seed = 7) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLAYERS = [
  { id: 1, name: 'Jugador A', pos: 'midfielder', arch: 10, skill: 0.8, play: 0.95 },
  { id: 2, name: 'Jugador B', pos: 'forward', arch: 11, skill: 0.3, play: 0.9 },
  { id: 3, name: 'Jugador C', pos: 'forward', arch: 12, skill: 0, play: 0.8 },
  { id: 4, name: 'Jugador D', pos: 'midfielder', arch: 5, skill: -0.4, play: 0.85 },
  { id: 5, name: 'Jugador E', pos: 'defender', arch: 4, skill: 0.1, play: 0.6 },
  { id: 6, name: 'Jugador F', pos: 'midfielder', arch: 8, skill: -0.2, play: 0.15 },
];

/**
 * Línea de tiempo (una fila por jugador y partido, con los mismos campos que
 * v_player_match_stats) y el ranking (person_stats) que sale de ella.
 */
export function makeFixture({ matches = 70, seed = 7 } = {}) {
  const r = rng(seed);
  const pois = (mean) => {
    // Poisson por inversión (medias chicas).
    let k = 0,
      p = Math.exp(-mean),
      s = p;
    const u = r();
    while (u > s && k < 60) {
      k++;
      p *= mean / k;
      s += p;
    }
    return k;
  };
  const timeline = [];
  const start = Date.parse('2026-10-25T20:00:00Z');
  for (let m = 0; m < matches; m++) {
    const playedAt = new Date(start + m * 9 * 3600e3).toISOString();
    let who = PLAYERS.filter((p) => r() < p.play);
    if (who.length < 2) who = PLAYERS.slice(0, 2);
    const teamSize = who.length;
    const oppSkill = 1200 + Math.round(r() * 800);
    const oppHumans = 2 + Math.floor(r() * 4);
    const matchType = m % 11 === 10 ? 'friendlyMatch' : m % 7 === 6 ? 'playoffMatch' : 'leagueMatch';
    const strength = who.reduce((a, p) => a + p.skill, 0) - (oppSkill - CLUB_SKILL) / 400;
    const gf = pois(Math.max(0.3, 2 + strength * 0.8));
    const ga = pois(Math.max(0.3, 2 - strength * 0.6));
    const outcome = gf > ga ? 'win' : gf < ga ? 'loss' : 'draw';
    const incomplete = m === 33;
    const rows = who.map((p) => {
      // Rota de vez en cuando: el medio A a veces juega de delantero, C a veces de medio.
      const rotate = (p.id === 1 && m % 6 === 0) || (p.id === 3 && m % 5 === 0);
      const position = rotate ? (p.pos === 'forward' ? 'midfielder' : 'forward') : p.pos;
      const arch = p.id === 4 && m % 4 === 0 ? 7 : p.arch;
      const secs = incomplete ? 2400 : r() < 0.1 ? 2700 + Math.round(r() * 2000) : 5400;
      const f = secs / 5400;
      const rating = Math.max(3, Math.min(10, 7 + p.skill + RATING_PER_HUMAN * (teamSize - 3) + RATING_PER_100_SKILL * ((oppSkill - CLUB_SKILL) / 100) + (r() - 0.5) * 0.8));
      const atk = position === 'forward' ? 1.6 : position === 'midfielder' ? 1 : 0.4;
      const goals = pois(0.5 * atk * (1 + p.skill) * f);
      const shots = goals + pois(2 * atk * f);
      const passAtt = pois(28 * f * (1 + p.skill * 0.2)) + 5;
      const passOk = Math.round(passAtt * (0.7 + 0.1 * p.skill + r() * 0.1));
      const tklAtt = pois(4 * f) + 1;
      const box = pois(shots * 0.7);
      const fwdOk = pois(8 * f) + 1;
      const inPos = pois(20) + 5;
      return {
        match_id: `m${m}`,
        played_at: playedAt,
        person_id: p.id,
        person_name: p.name,
        playername: p.name.replace(' ', ''),
        position,
        archetype_id: arch,
        pro_overall: 78 + p.id,
        seconds_played: secs,
        rating: Math.round(rating * 10) / 10,
        incomplete,
        goals,
        assists: pois(0.3 * (1 + p.skill) * f),
        goals_for: gf,
        goals_against: ga,
        outcome,
        opponent_skill_rating: oppSkill,
        club_skill_rating: CLUB_SKILL,
        opponent_humans: oppHumans,
        team_size: teamSize,
        match_type: matchType,
        club_division: 4,
        is_mom: false,
        shots,
        pass_attempts: passAtt,
        passes_made: passOk,
        tackle_attempts: tklAtt,
        tackles_made: Math.min(tklAtt, pois(tklAtt * 0.5)),
        saves: 0,
        goals_conceded: ga,
        clean_sheets_gk: 0,
        red_cards: m % 29 === 28 && p.id === 4 ? 1 : 0,
        dribbles_exp: pois(15 * f),
        interceptions_exp: pois(2 * f),
        possession_won_exp: pois(3 * f),
        possession_lost_exp: pois(5 * f),
        aerial_duels_won_exp: pois(1 * f),
        aerial_won_att_exp: pois(0.5 * f),
        aerial_won_def_exp: pois(0.5 * f),
        fouls_exp: pois(0.6 * f),
        fouls_won_exp: pois(0.6 * f),
        yellow_cards_exp: r() < 0.08 ? 1 : 0,
        penalties_conceded_exp: 0,
        second_assists_exp: pois(0.3 * f),
        shots_on_target_exp: Math.min(shots, pois(shots * 0.5)),
        shots_off_target_exp: pois(shots * 0.4),
        box_shots_on_exp: Math.min(box, pois(box * 0.6)),
        box_shots_off_exp: pois(box * 0.4),
        outside_shots_on_exp: pois(0.3),
        outside_shots_off_exp: pois(0.4),
        through_passes_exp: pois(3 * f),
        forward_passes_ok_exp: fwdOk,
        forward_passes_failed_exp: pois(3 * f),
        best_option_exp: pois(6 * f),
        should_have_passed_exp: pois(2 * f),
        long_passes_ok_exp: pois(2 * f),
        long_passes_failed_exp: pois(1 * f),
        first_time_passes_exp: pois(4 * f),
        offside_passes_exp: pois(0.3 * f),
        carries_exp: pois(12 * f * (p.id === 1 ? 1.4 : 1)),
        beats_exp: pois(2 * f),
        dispossessed_exp: pois(1 * f),
        crosses_ok_exp: pois(0.5 * f),
        crosses_failed_exp: pois(0.5 * f),
        first_time_goals_exp: 0,
        in_position_exp: inPos,
        out_of_position_exp: rotate ? pois(8) : pois(1.5),
        out_of_position_sev3_exp: rotate ? pois(2) : 0,
        fb_use_the_ball_exp: pois(1 * f),
      };
    });
    // Un solo MVP por partido: el de mejor calificación si ganamos.
    if (outcome === 'win') rows.reduce((a, b) => (b.rating > a.rating ? b : a)).is_mom = true;
    timeline.push(...rows);
  }
  return { timeline, ranking: rankingOf(timeline) };
}

/** Lo esencial de person_stats a partir de la línea de tiempo. */
export function rankingOf(timeline) {
  const clubMatches = new Set(timeline.map((t) => t.match_id)).size;
  const per = new Map();
  for (const t of timeline) {
    const p = per.get(t.person_id) ?? { person_id: t.person_id, person_name: t.person_name, matches: 0, seconds_played: 0, r: 0, mom: 0, club_matches: clubMatches };
    p.matches++;
    p.seconds_played += t.seconds_played;
    p.r += t.rating;
    p.mom += t.is_mom ? 1 : 0;
    per.set(t.person_id, p);
  }
  return [...per.values()].map((p) => ({ ...p, avg_rating: p.r / p.matches, minutes_played: p.seconds_played / 60, mom_count: p.mom, mom_pct: (100 * p.mom) / p.matches }));
}
