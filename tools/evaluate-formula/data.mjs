// Baja los datos con la clave PÚBLICA del dashboard (no hace falta ninguna clave privada).
// Uso: node tools/evaluate-formula/data.mjs <carpeta de salida>   (crea <carpeta>/r50.json)
import fs from 'node:fs';
import { fetchCapture } from './capture.mjs';
const out = process.argv[2];
const capture = await fetchCapture();
const { clubs, matches, pms, opp, opponentSnapshots } = capture;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(out + '/r50.json', JSON.stringify(capture));
for (const c of clubs) {
  const ms = matches.filter((m) => m.club_id === c.club_id);
  const byType = {};
  for (const m of ms) byType[m.match_type] = (byType[m.match_type] || 0) + 1;
  console.log(c.club_id, c.name, ms.length, JSON.stringify(byType), 'último', ms.at(-1)?.played_at);
}
console.log('filas jugador', pms.length, 'rivales', opp.length, 'fotos de clubes rivales', opponentSnapshots.length);
