const Flight = (() => {
  'use strict';
  const R_NM = 3440.065, D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const norm360 = (a) => ((a % 360) + 360) % 360;
  const norm180 = (a) => {
    a = norm360(a);
    return a > 180 ? a - 360 : a;
  };

  // ---- 구면 기하 (거리 단위: 해리 nm) ----
  function dist(a, b) {
    const p1 = a.lat * D2R, p2 = b.lat * D2R, dp = p2 - p1, dl = (b.lon - a.lon) * D2R;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function bearing(a, b) {
    const p1 = a.lat * D2R, p2 = b.lat * D2R, dl = (b.lon - a.lon) * D2R;
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return norm360(Math.atan2(y, x) * R2D);
  }
  function dest(p, brg, d) {
    const dl = d / R_NM, th = brg * D2R, p1 = p.lat * D2R, l1 = p.lon * D2R;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(dl) + Math.cos(p1) * Math.sin(dl) * Math.cos(th));
    const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(dl) * Math.cos(p1), Math.cos(dl) - Math.sin(p1) * Math.sin(p2));
    return { lat: p2 * R2D, lon: l2 * R2D };
  }
  function interp(a, b, f) {
    const d = dist(a, b) / R_NM;
    if (d < 1e-9) return { lat: a.lat, lon: a.lon };
    const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const p1 = a.lat * D2R, l1 = a.lon * D2R, p2 = b.lat * D2R, l2 = b.lon * D2R;
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    return { lat: Math.atan2(z, Math.hypot(x, y)) * R2D, lon: Math.atan2(y, x) * R2D };
  }

  // ---- 공항·활주로 (활주로 양 끝 좌표) ----
  const KIX = {
    code: 'KIX',
    name: '간사이국제공항',
    elev: 26,
    rwy: '24L',
    a: { lat: 34.4372, lon: 135.2590 },
    b: { lat: 34.4174, lon: 135.2290 },
  }; // 24L 시작 → 06R 끝
  const ICN = {
    code: 'ICN',
    name: '인천국제공항',
    elev: 23,
    rwy: '15L',
    a: { lat: 37.483944, lon: 126.440156 },
    b: { lat: 37.456381, lon: 126.464672 },
  }; // 15L 시작 → 33R 끝
  const depCrs = bearing(KIX.a, KIX.b); // 약 231° (남서쪽으로 이륙)
  const arrCrs = bearing(ICN.a, ICN.b); // 약 145° (북서쪽에서 들어와 남동쪽으로 착륙)

  // 인천 접근 패턴: 공항 서쪽을 지나 북상(다운윈드) → 우선회(베이스) → 최종 접근
  const X1 = dest(KIX.b, depCrs, 4.0); // 이륙 후 직진하다 우선회하는 지점
  const F1 = dest(ICN.a, arrCrs + 180, 9.0); // 최종 접근 시작 (활주로 9nm 전)
  const D2 = dest(F1, arrCrs + 90, 5.0); // 다운윈드 끝 (활주로 축에서 서쪽 5nm)
  const D1 = dest(D2, arrCrs, 22.0); // 다운윈드 시작

  // r: 선회 반경(nm). name 이 있으면 지도·표에 표시. over: 그 지점 이후 구간의 지역 설명.
  const WPS = [
    {
      id: 'KIX',
      ...dest(KIX.a, depCrs, 0.04),
      name: '간사이국제공항',
      short: 'KIX',
      airport: true,
      over: '간사이국제공항 24L 활주로',
    },
    { id: 'DER', ...KIX.b, over: '오사카만 · 공항섬 남서쪽 해상' },
    {
      id: 'X1',
      ...X1,
      r: 2.0,
      over: '오사카만 · 아와지섬 동쪽 해상',
      event: '우선회 · 북쪽 아카시 해협으로 기수를 돌립니다',
    },
    {
      id: 'AKASHI',
      lat: 34.615,
      lon: 135.020,
      r: 3,
      name: '아카시 해협',
      minZ: 7.6,
      over: '효고현 · 아카시~히메지',
      event: '아카시 해협 상공 통과',
    },
    {
      id: 'HIMEJI',
      lat: 34.785,
      lon: 134.690,
      r: 5,
      name: '히메지',
      minZ: 8.2,
      over: '효고·오카야마현 북부 · 주고쿠 산지',
    },
    {
      id: 'TSUYAMA',
      lat: 35.105,
      lon: 134.020,
      r: 5,
      name: '쓰야마',
      minZ: 8.2,
      over: '오카야마·돗토리현 경계 · 다이센산 부근',
    },
    { id: 'DAISEN', lat: 35.345, lon: 133.550, r: 5, name: '다이센산', minZ: 7.6, over: '돗토리현 · 요나고 부근' },
    {
      id: 'MIHO',
      lat: 35.492,
      lon: 133.236,
      r: 6,
      name: '요나고(미호)',
      short: '요나고',
      over: '동해 · 일본 산인 해안을 벗어나 한국 방향',
      event: '요나고 상공 · 일본 해안선을 벗어나 동해로',
    },
    {
      id: 'FIR',
      lat: 35.875,
      lon: 130.370,
      r: 6,
      name: '한·일 관제 경계',
      short: '관제 경계',
      over: '동해 · 인천 비행정보구역',
      event: '한국 비행정보구역(인천 FIR) 진입',
    },
    {
      id: 'POHANG',
      lat: 35.988,
      lon: 129.420,
      r: 6,
      name: '포항',
      short: '포항',
      over: '경상북도 · 포항~의성',
      event: '포항 상공 · 한반도 진입',
    },
    { id: 'UISEONG', lat: 36.370, lon: 128.700, r: 5, name: '의성', minZ: 8.2, over: '경상북도 · 의성~문경' },
    { id: 'MUNGYEONG', lat: 36.660, lon: 128.190, r: 5, name: '문경', minZ: 8.2, over: '충청북도 · 괴산~음성' },
    { id: 'EUMSEONG', lat: 36.940, lon: 127.690, r: 5, name: '음성', short: '음성', over: '경기도 남부 · 안성 부근' },
    { id: 'ANSEONG', lat: 37.005, lon: 127.280, r: 4, name: '안성', minZ: 8.6, over: '경기도 · 평택~화성' },
    {
      id: 'HWASEONG',
      lat: 37.100,
      lon: 126.780,
      r: 3,
      name: '화성 남양만',
      minZ: 8.6,
      over: '서해 경기만 · 대부도~영흥도 부근',
    },
    {
      id: 'D1',
      ...D1,
      r: 3,
      name: '영흥도 부근',
      minZ: 9,
      over: '영종도 서쪽 해상 · 공항을 오른쪽에 두고 북상',
      event: '다운윈드 진입 · 공항 서쪽을 따라 북상',
    },
    {
      id: 'D2',
      ...D2,
      r: 1.6,
      name: '선회 지점',
      minZ: 9.4,
      over: '강화도 남서쪽 해상 · 180° 선회 중',
      event: '우선회 시작 · 공항 쪽으로 되돌아갑니다',
    },
    { id: 'F1', ...F1, r: 1.6, over: '최종 접근 · 영종도 북서쪽에서 진입', event: '최종 접근 · 15L 활주로에 정렬' },
    { id: 'THR', ...ICN.a, over: '인천국제공항 15L 활주로' },
    { id: 'ICN', ...ICN.b, name: '인천국제공항', short: 'ICN', airport: true, over: '인천국제공항' },
  ];
  const IDX = {};
  WPS.forEach((w, i) => {
    IDX[w.id] = i;
  });

  // ---- 경로 생성: 직선 구간 + 각 지점의 원호 선회(fly-by) ----
  function buildPath(wps) {
    const pts = [], cum = [];
    let total = 0;
    const push = (p) => {
      if (pts.length) total += dist(pts[pts.length - 1], p);
      pts.push(p);
      cum.push(total);
    };
    const straight = (a, b) => {
      const n = Math.max(1, Math.ceil(dist(a, b) / 1.0));
      for (let k = 1; k <= n; k++) push(interp(a, b, k / n));
    };
    const wpS = new Array(wps.length).fill(0), turnS = new Array(wps.length).fill(null);
    push({ lat: wps[0].lat, lon: wps[0].lon });
    let from = wps[0];
    for (let i = 1; i < wps.length - 1; i++) {
      const B = wps[i];
      const back = bearing(B, wps[i - 1]);
      const inb = norm360(back + 180), out = bearing(B, wps[i + 1]);
      const turn = norm180(out - inb); // + 우선회, − 좌선회
      if (Math.abs(turn) < 0.5) {
        straight(from, B);
        wpS[i] = total;
        from = B;
        continue;
      }
      const R = B.r || 5, d = R * Math.tan(Math.abs(turn) * D2R / 2);
      const P1 = dest(B, back, d); // 선회 시작점
      straight(from, P1);
      const O = dest(P1, inb + (turn > 0 ? 90 : -90), R); // 선회 중심
      const a0 = bearing(O, P1), n = Math.max(2, Math.ceil(Math.abs(turn)));
      const s0 = total;
      for (let k = 1; k <= n; k++) push(dest(O, a0 + turn * k / n, R));
      wpS[i] = (s0 + total) / 2;
      turnS[i] = s0;
      from = pts[pts.length - 1];
    }
    straight(from, wps[wps.length - 1]);
    wpS[wps.length - 1] = total;
    return { pts, cum, total, wpS, turnS }; // wpS: 지점 통과 거리, turnS: 선회 시작 거리
  }
  const path = buildPath(WPS);

  function posAt(s) {
    const { pts, cum } = path;
    s = clamp(s, 0, path.total);
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (cum[m] <= s) lo = m;
      else hi = m;
    }
    const seg = cum[hi] - cum[lo], f = seg > 0 ? (s - cum[lo]) / seg : 0;
    return { lat: pts[lo].lat + (pts[hi].lat - pts[lo].lat) * f, lon: pts[lo].lon + (pts[hi].lon - pts[lo].lon) * f };
  }

  // ---- 시간 적분: 1초 간격으로 속도·고도 계산 ----
  const CRZ = 36000, CRZ_GS = 400; // 순항고도(ft), 순항 대지속도(kt, 겨울 맞바람 가정)
  const lerpTab = (tab, x) => {
    if (x <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) {
      if (x <= tab[i][0]) {
        const [x0, y0] = tab[i - 1], [x1, y1] = tab[i];
        return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
      }
    }
    return Infinity;
  };
  // 착지점까지 남은 거리(nm) → 강하 목표 고도(ft). 9.2nm 부터 약 3° 강하각.
  const DESC = [[0, ICN.elev], [9.2, 3000], [11.5, 3000], [24, 7000], [36, 10000], [42, 10000], [
    42 + (CRZ - 10000) / 318,
    CRZ,
  ]];
  // 착지점까지 남은 거리(nm) → 속도 상한(kt)
  const CAP = [[0, 138], [5, 145], [9, 160], [13, 185], [24, 210], [36, 240], [42, 250]];
  // 고도(ft) → 상승률(ft/분)
  const ROC = [[0, 2800], [10000, 2600], [20000, 2000], [30000, 1300], [36000, 700]];
  const speedByAlt = (h) => h <= 10000 ? 250 : 290 + (h - 10000) / (CRZ - 10000) * (CRZ_GS - 290);

  function simulate() {
    const total = path.total;
    const sTD = path.wpS[IDX.THR] + 0.2; // 착지점 (활주로 시작에서 약 370m)
    const sDown = path.wpS[IDX.D1], sBase = path.wpS[IDX.D2] - 1.26, sFinal = path.wpS[IDX.F1] + 1.26;
    const T = [], S = [], H = [], V = [], PH = [];
    let t = 0, s = 0, v = 0, h = KIX.elev, airborne = false, landed = false, atCrz = false;
    for (; t < 4 * 3600; t++) {
      const dtg = sTD - s;
      let ph;
      if (landed) ph = v > 0 ? 8 : 9;
      else if (!airborne) ph = 0;
      else if (!atCrz) ph = h < 10000 ? 1 : 2;
      else if (h >= CRZ - 0.5) ph = 3;
      else if (s < sDown) ph = 4;
      else if (s < sBase) ph = 5;
      else if (s < sFinal) ph = 6;
      else ph = 7;
      T.push(t);
      S.push(s);
      H.push(h);
      V.push(v);
      PH.push(ph);
      if (landed && v <= 0) break;

      let vt, acc, dec;
      if (landed) {
        vt = 0;
        acc = 0;
        dec = v > 60 ? 3.2 : 2.0;
      } else if (!airborne) {
        vt = 175;
        acc = 3.4;
        dec = 3;
      } else {
        vt = Math.min(speedByAlt(h), lerpTab(CAP, dtg));
        acc = 1.1;
        dec = 0.9;
      }
      v = Math.max(0, v + clamp(vt - v, -dec, acc));
      s += v / 3600;
      if (s >= total) {
        s = total;
        v = 0;
      }
      if (!airborne && !landed && v >= 150) airborne = true; // 이륙(부양)
      if (airborne) {
        const d2 = sTD - s;
        if (d2 <= 0) {
          airborne = false;
          landed = true;
          h = ICN.elev;
        } else {
          h = Math.min(h + lerpTab(ROC, h) / 60, CRZ, lerpTab(DESC, d2));
          if (h >= CRZ) atCrz = true;
        }
      }
    }
    const n = T.length;
    const ts = {
      n,
      t: Float32Array.from(T),
      s: Float64Array.from(S),
      alt: Float32Array.from(H),
      gs: Float32Array.from(V),
      phase: Uint8Array.from(PH),
      hdg: new Float32Array(n),
      lat: new Float64Array(n),
      lon: new Float64Array(n),
      vs: new Float32Array(n),
      bank: new Float32Array(n),
      pitch: new Float32Array(n),
    };
    for (let k = 0; k < n; k++) {
      const p = posAt(S[k]);
      ts.lat[k] = p.lat;
      ts.lon[k] = p.lon;
      ts.hdg[k] = bearing(posAt(Math.max(0, S[k] - 0.03)), posAt(Math.min(total, S[k] + 0.03)));
    }
    let vs = 0, bank = 0, pitch = 0;
    for (let k = 0; k < n; k++) {
      const k0 = Math.max(0, k - 1), k1 = Math.min(n - 1, k + 1), span = Math.max(1, k1 - k0);
      const air = PH[k] >= 1 && PH[k] <= 7;
      const vsRaw = air ? (H[k1] - H[k0]) / span * 60 : 0; // ft/분
      vs += (vsRaw - vs) * 0.22;
      const omega = norm180(ts.hdg[k1] - ts.hdg[k0]) / span; // 선회율 °/초
      const bankRaw = air ? clamp(Math.atan(V[k] * 0.5144 * omega * D2R / 9.81) * R2D, -30, 30) : 0;
      bank += (bankRaw - bank) * 0.28;
      const gamma = V[k] > 40 ? Math.atan2(vsRaw / 60, V[k] * 1.6878) * R2D : 0; // 비행경로각
      const aoa = 2.5 + clamp((250 - V[k]) / 100, 0, 1) * 3;
      const pitchRaw = air ? gamma + aoa : 0;
      pitch += (pitchRaw - pitch) * 0.2;
      ts.vs[k] = vs;
      ts.bank[k] = bank;
      ts.pitch[k] = pitch;
    }
    return { ts, sTD };
  }
  const { ts, sTD } = simulate();

  // ---- 주요 사건(이륙, 순항 도달, 강하 시작 …) ----
  const firstIdx = (pred) => {
    for (let k = 0; k < ts.n; k++) if (pred(k)) return k;
    return -1;
  };
  const tAtS = (s) => {
    const k = firstIdx((i) => ts.s[i] >= s);
    return k < 0 ? ts.t[ts.n - 1] : ts.t[k];
  };
  const events = [];
  const addEv = (k, text) => {
    if (k >= 0) events.push({ t: ts.t[k], text });
  };
  addEv(firstIdx((k) => ts.phase[k] >= 1), '이륙! 간사이국제공항을 떠납니다');
  addEv(firstIdx((k) => ts.phase[k] <= 2 && ts.alt[k] >= 10000), '고도 10,000 ft 통과 · 계속 상승');
  addEv(firstIdx((k) => ts.phase[k] === 3), '순항고도 36,000 ft (FL360) 도달');
  addEv(firstIdx((k) => ts.phase[k] === 4), '강하 시작 · 인천을 향해 고도를 낮춥니다');
  addEv(firstIdx((k) => ts.phase[k] >= 4 && ts.alt[k] <= 10000), '고도 10,000 ft 통과 · 접근 준비');
  addEv(firstIdx((k) => ts.phase[k] === 8), '착륙! 인천국제공항 15L 활주로');
  addEv(ts.n - 1, '인천국제공항 도착');
  WPS.forEach((w, i) => {
    if (w.event) events.push({ t: tAtS(path.turnS[i] ?? path.wpS[i]), text: w.event });
  });
  { // 다운윈드에서 공항을 바로 옆(오른쪽)에 두고 지나가는 순간
    const mid = interp(ICN.a, ICN.b, 0.5);
    let best = Infinity, sBest = 0;
    path.pts.forEach((p, i) => {
      const s = path.cum[i];
      if (s < path.wpS[IDX.D1] || s > path.wpS[IDX.D2]) return;
      const d = dist(p, mid);
      if (d < best) {
        best = d;
        sBest = s;
      }
    });
    events.push({ t: tAtS(sBest), text: '오른쪽에 인천공항 · 지나친 뒤 돌아서 내려갑니다' });
  }
  events.sort((a, b) => a.t - b.t);

  return { WPS, IDX, KIX, ICN, path, ts, events, posAt, dist, bearing, depCrs, arrCrs, CRZ, sTD };
})();
if (typeof module !== 'undefined') module.exports = Flight;
