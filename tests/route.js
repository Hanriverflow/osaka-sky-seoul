// 항로와 고도 계산(src/flight.js)이 말이 되는지 숫자로 본다:  node tests/route.js
const F = require('../src/flight.js'), ts = F.ts, n = ts.n;
const km = (x) => (x * 1.852).toFixed(0);
const hms = (s) => new Date(s * 1000).toISOString().substr(11, 8);
console.log('depCrs', F.depCrs.toFixed(1), 'arrCrs', F.arrCrs.toFixed(1));
console.log(
  'total nm',
  F.path.total.toFixed(1),
  'km',
  km(F.path.total),
  'pts',
  F.path.pts.length,
  'samples',
  n,
  'duration',
  hms(ts.t[n - 1]),
);
const names = ['roll', 'initclimb', 'climb', 'cruise', 'descent', 'downwind', 'base', 'final', 'rollout', 'arrived'];
let prev = -1;
for (let k = 0; k < n; k++) {
  if (ts.phase[k] !== prev) {
    prev = ts.phase[k];
    console.log(
      hms(ts.t[k]),
      names[prev].padEnd(10),
      's=' + ts.s[k].toFixed(1) + 'nm',
      'alt=' + ts.alt[k].toFixed(0),
      'gs=' + ts.gs[k].toFixed(0),
      'hdg=' + ts.hdg[k].toFixed(0),
    );
  }
}
console.log('--- waypoints');
F.WPS.forEach((w, i) => {
  const s = F.path.wpS[i];
  let k = 0;
  while (k < n - 1 && ts.s[k] < s) k++;
  console.log(
    w.id.padEnd(10),
    's=' + s.toFixed(1).padStart(6),
    km(s).padStart(4) + 'km',
    hms(ts.t[k]),
    'alt=' + ts.alt[k].toFixed(0).padStart(6),
    'gs=' + ts.gs[k].toFixed(0).padStart(4),
    'hdg=' + ts.hdg[k].toFixed(0).padStart(4),
    'bank=' + ts.bank[k].toFixed(1),
  );
});
let maxBank = 0, minVs = 0, maxVs = 0, maxPitch = -99, minPitch = 99, mono = true, maxDh = 0;
for (let k = 1; k < n; k++) {
  maxBank = Math.max(maxBank, Math.abs(ts.bank[k]));
  minVs = Math.min(minVs, ts.vs[k]);
  maxVs = Math.max(maxVs, ts.vs[k]);
  maxPitch = Math.max(maxPitch, ts.pitch[k]);
  minPitch = Math.min(minPitch, ts.pitch[k]);
  if (ts.s[k] < ts.s[k - 1]) mono = false;
  maxDh = Math.max(maxDh, Math.abs(ts.alt[k] - ts.alt[k - 1]));
}
console.log({ maxBank, minVs, maxVs, maxPitch, minPitch, mono, maxDhPerSec: maxDh });
console.log('--- events');
F.events.forEach((e) => console.log(hms(e.t), e.text));
console.log(
  'end: s',
  ts.s[n - 1].toFixed(2),
  'total',
  F.path.total.toFixed(2),
  'sTD',
  F.sTD.toFixed(2),
  'alt',
  ts.alt[n - 1],
);
// tangent overlap check
let bad = 0;
for (let i = 1; i < F.path.wpS.length; i++) if (F.path.wpS[i] <= F.path.wpS[i - 1]) bad++;
console.log('wpS monotonic violations', bad);
// path kink check: max heading change between consecutive path segments
let maxKink = 0, at = 0;
const P = F.path.pts;
for (let i = 1; i < P.length - 1; i++) {
  const a = F.bearing(P[i - 1], P[i]), b = F.bearing(P[i], P[i + 1]);
  let d = Math.abs(((b - a + 540) % 360) - 180);
  if (d > maxKink) {
    maxKink = d;
    at = F.path.cum[i];
  }
}
console.log('max kink deg', maxKink.toFixed(2), 'at s', at.toFixed(1));
if (bad || !mono || maxKink > 3) {
  console.log('실패: 항로가 끊기거나 꺾였습니다');
  process.exitCode = 1;
} else console.log('통과');
