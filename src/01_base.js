// 선물 파일을 만들 때 쓸 원본. 글꼴이 먼저 도착해 바뀐 줄은 되돌린다
const SOURCE = '<!DOCTYPE html>\n' +
  document.documentElement.outerHTML.replace('media="all" onload', 'media="print" onload');
import * as THREE from 'three';

const F = Flight, ts = F.ts, N = ts.n, T_END = N - 1, wpS = F.path.wpS, IDX = F.IDX;
const D2R = Math.PI / 180, R2D = 180 / Math.PI, NM = 1.852;
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, f) => a + (b - a) * f;
const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const n360 = (a) => ((a % 360) + 360) % 360,
  n180 = (a) => {
    a = n360(a);
    return a > 180 ? a - 360 : a;
  };
const rng = (seed) => () => {
  seed |= 0;
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const TOUCH = matchMedia('(pointer: coarse)').matches, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------
//  좌표: 1 단위 = 1 km. 동쪽 +X, 북쪽 −Z, 위 +Y. 원점은 동해(북위 36°, 동경 131°)
// ---------------------------------------------------------------------
const WC = 40075.017 * Math.cos(36 * D2R);
const merX = (lon) => (lon + 180) / 360;
const merY = (lat) => {
  const s = Math.sin(lat * D2R);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const OX = merX(131), OY = merY(36);
const toX = (lon) => (merX(lon) - OX) * WC, toZ = (lat) => (merY(lat) - OY) * WC;
const EARTH = 6371, EXAG = 1.6, GEAR = 0.0039, RWY_Y = 0.0016 * EXAG + 0.0005;
const APS = [F.KIX, F.ICN].map((a) => ({
  x: (toX(a.a.lon) + toX(a.b.lon)) / 2,
  z: (toZ(a.a.lat) + toZ(a.b.lat)) / 2,
  a: new THREE.Vector3(toX(a.a.lon), RWY_Y, toZ(a.a.lat)),
  b: new THREE.Vector3(toX(a.b.lon), RWY_Y, toZ(a.b.lat)),
}));

function sample(t) {
  t = clamp(t, 0, T_END);
  const k = Math.min(N - 2, Math.floor(t)), f = t - k, L = (a) => a[k] + (a[k + 1] - a[k]) * f;
  const s = L(ts.s), p = F.posAt(s), elev = lerp(F.KIX.elev, F.ICN.elev, s / F.path.total), alt = L(ts.alt);
  return {
    t,
    s,
    alt,
    gs: L(ts.gs),
    vs: L(ts.vs),
    bank: L(ts.bank),
    pitch: L(ts.pitch),
    lat: p.lat,
    lon: p.lon,
    hdg: n360(ts.hdg[k] + n180(ts.hdg[k + 1] - ts.hdg[k]) * f),
    phase: ts.phase[f > .5 ? k + 1 : k],
    x: toX(p.lon),
    z: toZ(p.lat),
    y: RWY_Y + GEAR + Math.max(0, alt - elev) * 0.0003048,
  };
}
const kAtS = (s) => {
  let lo = 0, hi = N - 1;
  while (lo < hi) {
    const m = lo + hi >> 1;
    if (ts.s[m] < s) lo = m + 1;
    else hi = m;
  }
  return lo;
};

// ---------------------------------------------------------------------
//  그날의 해와 달 (천문 계산, 오차 약 0.5° 이내)
// ---------------------------------------------------------------------
function altAz(raDeg, decDeg, jd, lat, lon) {
  const n = jd - 2451545, lst = (18.697374558 + 24.06570982441908 * n) * 15 + lon;
  const H = n180(lst - raDeg) * D2R, d = decDeg * D2R, p = lat * D2R;
  const alt = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H));
  const az = Math.atan2(
    -Math.cos(d) * Math.sin(H),
    Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H),
  );
  return { alt: alt * R2D, az: n360(az * R2D) };
}
const eclToEq = (l, b) => {
  const e = 23.439 * D2R;
  l *= D2R;
  b *= D2R;
  return {
    ra: n360(Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) * R2D),
    dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) * R2D,
  };
};
function sunMoon(jd, lat, lon) {
  const n = jd - 2451545, T = n / 36525, S = (d) => Math.sin(d * D2R);
  const g = 357.528 + .9856003 * n, sl = 280.46 + .9856474 * n + 1.915 * S(g) + .02 * S(2 * g);
  const ml = 218.32 + 481267.881 * T + 6.29 * S(135 + 477198.87 * T) - 1.27 * S(259.3 - 413335.36 * T) +
    .66 * S(235.7 + 890534.22 * T) + .21 * S(269.9 + 954397.74 * T) - .19 * S(357.5 + 35999.05 * T) -
    .11 * S(186.5 + 966404.03 * T);
  const mb = 5.13 * S(93.3 + 483202.02 * T) + .28 * S(228.2 + 960400.89 * T) - .28 * S(318.3 + 6003.15 * T) -
    .17 * S(217.6 - 407332.21 * T);
  const s = eclToEq(sl, 0), m = eclToEq(ml, mb);
  return {
    sun: altAz(s.ra, s.dec, jd, lat, lon),
    moon: altAz(m.ra, m.dec, jd, lat, lon),
    phase: n360(ml - sl),
    lit: (1 - Math.cos((ml - sl) * D2R)) / 2,
  };
}
const dirOf = (alt, az, v = new THREE.Vector3()) =>
  v.set(Math.sin(az * D2R) * Math.cos(alt * D2R), Math.sin(alt * D2R), -Math.cos(az * D2R) * Math.cos(alt * D2R));

// ---------------------------------------------------------------------
//  담는 내용: 이름, 탄 날, 다녀온 곳, 사진, 편지. 모두 안 적어도 되고, 그때는 누구에게나 맞는 말이 나온다
// ---------------------------------------------------------------------
const LETTER =
  '오사카에서 함께 걷고, 먹고, 웃었던 날들을 오래오래 기억할게요.\n함께라서 더 좋은 여행이었어요.\n우리 또 떠나요!';
// 다녀온 곳: [이름, 위도, 경도, 오사카 시내인가]. 고르면 하늘에서 금빛 이름표로 보인다
const SPOTS = [
  ['오사카성', 34.6872, 135.5254, 1],
  ['도톤보리', 34.6690, 135.5016, 1],
  ['유니버설 스튜디오', 34.6656, 135.4325, 1],
  ['가이유칸', 34.6552, 135.4294, 1],
  ['우메다 공중정원', 34.7053, 135.4905, 1],
  ['신세카이', 34.6525, 135.5063, 1],
  ['아베노 하루카스', 34.6458, 135.5140, 1],
  ['교토', 35.0037, 135.7690],
  ['나라', 34.6829, 135.8430],
  ['고베', 34.6946, 135.1952],
  ['히메지성', 34.8393, 134.6940],
  ['아리마 온천', 34.7970, 135.2470],
];
const empty = () => ({ name: '', date: '', time: '', places: [], letter: '', from: '', photos: [] }), gift = empty();
const KEY = 'osaka-sky-seoul';
let embedded = null;
try {
  embedded = JSON.parse($('gift-data').textContent);
} catch { /* 담긴 것이 없는 파일 */ }
if (embedded) Object.assign(gift, embedded);
else {try {
    Object.assign(gift, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch { /* 저장소 사용 불가 */ }}
if (!Array.isArray(gift.places)) gift.places = [];
// 땅 사진은 이 페이지 옆 map/ 폴더에 있다. 선물 파일은 파일로 열리므로, 그 파일을 만든 주소에서 가져온다
const SITE = '/*SITE*/',
  HOME = embedded?.home || (/^http/.test(location.protocol) ? new URL('.', location.href).href : SITE);
const db = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open(KEY, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('p');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
async function savePhotos() {
  if (embedded) return;
  try {
    const d = await db();
    d.transaction('p', 'readwrite').objectStore('p').put(gift.photos, 'all');
  } catch {
    say('사진을 이 브라우저에 저장하지 못했어요. 창을 닫으면 사라져요.');
  }
}
async function loadPhotos() {
  if (embedded) return;
  try {
    const d = await db();
    await new Promise((ok) => {
      const r = d.transaction('p').objectStore('p').get('all');
      r.onsuccess = () => {
        if (r.result) gift.photos = r.result;
        ok();
      };
      r.onerror = ok;
    });
  } catch { /* 저장소 사용 불가 */ }
}
const saveText = () => {
  if (embedded) return;
  try {
    const { photos, ...rest } = gift;
    localStorage.setItem(KEY, JSON.stringify(rest));
  } catch { /* 저장소 사용 불가 */ }
};
// 이름은 적었을 때만 나온다
const nameOf = () => gift.name.trim(),
  titleOf = () => nameOf() ? `${nameOf()}의 하늘길` : '오사카에서 집으로',
  shipOf = () => nameOf() ? `${nameOf()}호` : '하늘길',
  starsOf = () => nameOf() ? `${nameOf()} 사랑해` : '함께여서 좋았어';
const josa = (w, a, b) => {
  const c = w.charCodeAt(w.length - 1);
  return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b);
}; // 오사카성이, 교토가
let msgT = 0;
function say(t) {
  $('msg').textContent = t;
  $('msg').classList.add('on');
  clearTimeout(msgT);
  msgT = setTimeout(() => $('msg').classList.remove('on'), 4200);
}
// 날짜를 비워 두면 오늘, 시각을 비워 두면 해 지기 두 시간 전쯤 도착하는 비행으로 보여 준다. 햇빛이 비스듬해서 산과 구름이 가장 입체로 보이는 때다
const two = (n) => String(n).padStart(2, '0'),
  jdOf = (day, time) => new Date(`${day}T${time}:00+09:00`).getTime() / 86400e3 + 2440587.5;
const dayOf = () => {
  if (gift.date) return gift.date;
  const d = new Date();
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
let goldT = ['', ''];
const timeOf = () => {
  if (gift.time) return gift.time;
  const day = dayOf();
  if (goldT[0] !== day) {
    const j = jdOf(day, '12:00');
    let m = 0;
    while (m < 600 && sunMoon(j + m / 1440, 37.46, 126.44).sun.alt > -.8) m += 5;
    m = Math.round((720 + m - 200) / 10) * 10;
    goldT = [day, `${two(m / 60 | 0)}:${two(m % 60)}`];
  }
  return goldT[1];
};
const jd0 = () => jdOf(dayOf(), timeOf());
