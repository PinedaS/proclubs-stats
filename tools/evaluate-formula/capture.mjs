// Lee los datos con la clave PÚBLICA del dashboard (no hace falta ninguna clave privada).
import fs from 'node:fs';
const cfg = fs.readFileSync(new URL('../../dashboard/config.js', import.meta.url), 'utf8');
const URL_ = cfg.match(/SUPABASE_URL\s*=\s*['"]([^'"]+)/)[1];
const KEY = cfg.match(/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)/)[1];

async function get(path) {
  const all = [];
  for (let off = 0; ; off += 1000) {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${off}-${off + 999}` } });
    if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    all.push(...j);
    if (j.length < 1000) return all;
  }
}

export async function fetchCapture() {
  const clubs = await get('clubs?select=club_id,name');
  const matches = await get('matches?select=*&order=played_at.asc,match_id.asc');
  const pms = await get('v_player_match_stats?select=*&order=played_at.asc,match_id.asc,player_id.asc');
  const opp = await get('v_opponent_player_stats?select=*');
  const rivalTotals = await get('rival_daily_totals?select=*&order=day,position,has_events');
  const opponentSnapshots = await get('v_opponent_snapshots?select=for_club_id,opponent_club_id,snapshot_date,games_played&order=for_club_id,opponent_club_id,snapshot_date');
  const clubSnapshots = await get('club_snapshots?select=club_id,snapshot_date,captured_at,skill_rating,promotions,relegations&order=club_id,snapshot_date');
  return { clubs, matches, pms, opp, rivalTotals, opponentSnapshots, clubSnapshots };
}
