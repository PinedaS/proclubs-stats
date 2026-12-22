import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import * as C from '../calc.js';

const original = process.env.TZ;
after(() => {
  if (original === undefined) delete process.env.TZ;
  else process.env.TZ = original;
});

// 03:30 UTC del lunes 2 = 22:30 del domingo 1 en Colombia.
const sundayNight = '2026-11-02T03:30:00Z';

for (const zone of ['America/Bogota', 'UTC', 'Asia/Tokyo', 'Pacific/Honolulu']) {
  describe('fechas con el aparato en ' + zone, () => {
    test('día y semana son los de Colombia', () => {
      process.env.TZ = zone;
      assert.equal(C.colDay(sundayNight), '2026-11-01');
      assert.equal(C.weekKey(sundayNight), '2026-10-26');
      assert.equal(C.weekKey('2026-11-02T05:00:00Z'), '2026-11-02');
      assert.deepEqual(C.weeklyAverages([{ match_id: '1', person_id: 1, rating: 8, played_at: sundayNight }]), [{ week: '2026-10-26', avg: 8, n: 1 }]);
      assert.match(C.fmtDate(sundayNight, false), /^1\D/);
      assert.match(C.shortTime(sundayNight), /^10:30/);
      assert.match(C.datesFilterLabel({ lastN: null, seasonNo: null, from: '2026-11-03', to: '' }), /^3 .+ – hoy$/);
    });

    test('los filtros empiezan a medianoche de Colombia', () => {
      process.env.TZ = zone;
      assert.equal(C.dayStart('2026-11-01'), '2026-11-01T05:00:00.000Z');
      assert.equal(C.dayStart('2026-12-31', 1), '2027-01-01T05:00:00.000Z');
    });
  });
}

test('una fecha vacía o inválida no filtra ni lanza errores', () => {
  for (const value of ['', '12026-12-01', '2026-13-01', 'x']) assert.equal(C.dayStart(value), null);
  assert.equal(C.addDays('2026-12-30', 3), '2027-01-02');
});
