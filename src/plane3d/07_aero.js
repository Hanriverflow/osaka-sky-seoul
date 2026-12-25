// ---------------------------------------------------------------------
//  공기의 흐름과 힘의 계산. 화면을 건드리지 않는 순수한 계산이다. tests/lift.mjs 가 이 파일을 그대로 읽어서 실제 수치와 견준다
//  ① 날개 단면 둘레의 흐름 (2차원 패널법)   ② 비행기 전체에 걸리는 네 힘
// ---------------------------------------------------------------------
// ① 단면 둘레를 곧은 판 여러 개로 나누고, 판마다 공기가 솟는 세기를 하나씩, 그리고 모든 판에 같은 세기의 소용돌이를 둔다 (Hess–Smith 패널법)
//    "겉면을 뚫고 지나는 흐름이 없다" 와 "뒷전에서 위아래 흐름이 나란히 떠난다(쿠타 조건)" 를 맞추는 세기를 구하면, 둘레 어디서든 바람의 속도가 나온다
//    길이의 단위는 시위, 속도의 단위는 불어오는 바람의 빠르기. x 는 앞전에서 뒷전 쪽, y 는 위쪽이다
// 단면의 둘레 점. 뒷전에서 아랫면을 따라 앞전으로 가서, 윗면을 따라 뒷전으로 돌아온다. t: 두께비. 뒷전의 얇은 틈은 가운데로 모아 닫는다
function foilLoop(t, n = 40) {
  const P = [], te = (up(1) + lo(1)) / 2 * t;
  for (let i = 0; i <= n; i++) { const c = (1 + Math.cos(i / n * Math.PI)) / 2; P.push(i ? [c, lo(c) * t] : [1, te]); }
  for (let i = 1; i <= n; i++) { const c = (1 - Math.cos(i / n * Math.PI)) / 2; P.push(i < n ? [c, up(c) * t] : [1, te]); }
  return P;
}
// 판 j 가 점 (x, y) 에 만드는 속도. 솟는 세기가 1 일 때의 값을 out 에 적는다. 소용돌이(반시계 방향이 +)가 만드는 속도는 이것을 90° 돌린 [-v, u] 이다
function panelVel(b, j, x, y, out) {
  const dx = x - b.x[j], dy = y - b.y[j], tx = b.tx[j], ty = b.ty[j], L = b.len[j], xi = dx * tx + dy * ty, eta = dy * tx - dx * ty;
  const ut = Math.log((xi * xi + eta * eta) / ((xi - L) * (xi - L) + eta * eta)) / (4 * Math.PI), un = (Math.atan2(eta, xi - L) - Math.atan2(eta, xi)) / (2 * Math.PI);
  out[0] = ut * tx - un * ty; out[1] = ut * ty + un * tx;
}
// 둘레 점으로 판을 만들고, 판끼리 주고받는 영향을 미리 셈해 둔다. An[i·n + j]: 판 j 의 솟음이 판 i 의 한가운데에 만드는 속도 가운데 겉면에 수직인 몫, At: 겉면을 따르는 몫
function flowBody(P) {
  const n = P.length - 1, F = k => new Float64Array(k), b = { n, x: F(n + 1), y: F(n + 1), tx: F(n), ty: F(n), len: F(n), mx: F(n), my: F(n), An: F(n * n), At: F(n * n), per: 0 }, w = [0, 0];
  P.forEach(([x, y], i) => { b.x[i] = x; b.y[i] = y; });
  for (let j = 0; j < n; j++) { const dx = b.x[j + 1] - b.x[j], dy = b.y[j + 1] - b.y[j], L = Math.hypot(dx, dy); b.len[j] = L; b.tx[j] = dx / L; b.ty[j] = dy / L; b.mx[j] = (b.x[j] + b.x[j + 1]) / 2; b.my[j] = (b.y[j] + b.y[j + 1]) / 2; b.per += L; }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i === j) { b.An[i * n + j] = .5; continue; } panelVel(b, j, b.mx[i], b.my[i], w); b.An[i * n + j] = w[1] * b.tx[i] - w[0] * b.ty[i]; b.At[i * n + j] = w[0] * b.tx[i] + w[1] * b.ty[i]; }
  return b;
}
// A x = r 을 푼다 (n×n, 행 우선). A 와 r 을 그 자리에서 바꾸고, 답은 r 에 남는다
function linSolve(A, r, n) {
  for (let c = 0; c < n; c++) {
    let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(A[i * n + c]) > Math.abs(A[p * n + c])) p = i;
    if (p !== c) { for (let k = c; k < n; k++) { const t = A[c * n + k]; A[c * n + k] = A[p * n + k]; A[p * n + k] = t; } const t = r[c]; r[c] = r[p]; r[p] = t; }
    const d = A[c * n + c]; for (let i = c + 1; i < n; i++) { const f = A[i * n + c] / d; if (!f) continue; for (let k = c; k < n; k++) A[i * n + k] -= f * A[c * n + k]; r[i] -= f * r[c]; }
  }
  for (let i = n - 1; i >= 0; i--) { let s = r[i]; for (let k = i + 1; k < n; k++) s -= A[i * n + k] * r[k]; r[i] = s / A[i * n + i]; }
  return r;
}
// 받음각 al(rad) 로 바람이 불어올 때의 흐름을 푼다. 돌려주는 cl 은 단면의 양력 계수 (쿠타–주콥스키: 양력 = 밀도 × 빠르기 × 순환)
//   sep 를 주지 않으면 흐름이 뒷전까지 붙어 있는 경우다. 소용돌이의 세기를 쿠타 조건으로 정한다
//   sep = { cl, xs } 를 주면 윗면의 xs 뒤로는 흐름이 떨어져 나간 경우다. 순환은 주어진 cl 로 정해 두고, 떨어져 나간 자리의 겉면이 공기를 q 만큼 내뿜는다고 본다
//   (경계층 풀이에서 흐름이 밀려난 두께를 흉내 낼 때 쓰는 방법이다). 뒷전에서 위아래 흐름이 나란히 떠나도록 q 를 정한다. wake = 그렇게 생긴 뒤흐름의 폭
function flowSolve(b, al, sep) {
  const n = b.n, m = n + 1, A = new Float64Array(m * m), r = new Float64Array(m), ca = Math.cos(al), sa = Math.sin(al), An = b.An, At = b.At, gam = sep ? -sep.cl / (2 * b.per) : 0;
  let kn = 0, kt = 0, blow = 0;                  // 소용돌이 세기 1 이 뒷전의 두 판에 만드는 속도 (쿠타 조건의 몫)
  for (let j = 0; j < n; j++) { A[n * m + j] = At[j] + At[(n - 1) * n + j]; kt -= An[j] + An[(n - 1) * n + j]; }
  for (let i = 0; i < n; i++) {
    let g = 0; for (let j = 0; j < n; j++) { A[i * m + j] = An[i * n + j]; g += At[i * n + j]; }
    r[i] = ca * b.ty[i] - sa * b.tx[i];          // 겉면에 수직인 속도가 0 이 되게 (바람의 수직 몫을 지운다)
    if (sep) { const w = i < n / 2 ? 0 : clamp((b.x[i + 1] - sep.xs) / (b.x[i + 1] - b.x[i])); A[i * m + n] = -w; r[i] -= gam * g; blow += w * b.len[i]; } else A[i * m + n] = g;
  }
  r[n] = -(ca * (b.tx[0] + b.tx[n - 1]) + sa * (b.ty[0] + b.ty[n - 1])); if (sep) r[n] -= gam * kt; else A[n * m + n] = kt;
  linSolve(A, r, m);
  return { b, al, ca, sa, sig: r.subarray(0, n), gam: sep ? gam : r[n], cl: sep ? sep.cl : -2 * r[n] * b.per, wake: sep ? r[n] * blow : 0 };
}
// 점 (x, y) 에서의 바람의 속도
const flowW = [0, 0];
function flowVel(s, x, y, out) {
  const b = s.b; let u = s.ca, v = s.sa;
  for (let j = 0; j < b.n; j++) { panelVel(b, j, x, y, flowW); u += s.sig[j] * flowW[0] - s.gam * flowW[1]; v += s.sig[j] * flowW[1] + s.gam * flowW[0]; }
  out[0] = u; out[1] = v; return out;
}
// 겉면을 따라 흐르는 속도 vt 와 압력 계수 cp (판마다), 그리고 그 압력을 둘레로 다 더해서 얻는 양력 계수 clp. 순환으로 구한 cl 과 맞아야 한다
function flowSurface(s) {
  const b = s.b, n = b.n, vt = new Float64Array(n), cp = new Float64Array(n); let fx = 0, fy = 0, stag = 0;
  for (let i = 0; i < n; i++) { let v = s.ca * b.tx[i] + s.sa * b.ty[i]; for (let j = 0; j < n; j++) v += s.sig[j] * b.At[i * n + j] - s.gam * b.An[i * n + j]; vt[i] = v; cp[i] = 1 - v * v; fx -= cp[i] * b.ty[i] * b.len[i]; fy += cp[i] * b.tx[i] * b.len[i]; }
  for (let i = 1; i < n; i++) if (vt[i - 1] < 0 && vt[i] >= 0 && b.mx[i] < .5) stag = i;   // 앞전 근처에서 흐름이 위아래로 갈라지는 자리
  return { vt, cp, clp: -(fy * s.ca - fx * s.sa), stag };
}
const flowInside = (b, x, y) => { let c = false; for (let i = 0, j = b.n - 1; i < b.n; j = i++) if ((b.y[i] > y) !== (b.y[j] > y) && x < (b.x[j] - b.x[i]) * (y - b.y[i]) / (b.y[j] - b.y[i]) + b.x[i]) c = !c; return c; };
// 흐름선: (x, y) 에서 바람을 따라 ds 씩 나아가며 점을 모은다. dir = -1 이면 거슬러 올라간다. 돌려주는 값은 [x, y, 그 점까지 걸린 시간, …]
// 바람을 따라 xmax 만큼 나아갔거나(바람 방향으로 잰 거리), 날개 속으로 들어갔거나, 흐름이 멎은 곳에서 그친다
function flowLine(s, x, y, ds, xmax, dir = 1, nmax = 400) {
  const L = [x, y, 0], a = [0, 0], c = [0, 0]; let t = 0;
  for (let i = 0; i < nmax && (x * s.ca + y * s.sa) * dir < xmax; i++) {
    flowVel(s, x, y, a); let q = Math.hypot(a[0], a[1]); if (q < 1e-3) break;
    flowVel(s, x + dir * a[0] / q * ds / 2, y + dir * a[1] / q * ds / 2, c); q = Math.hypot(c[0], c[1]); if (q < 1e-3) break;
    x += dir * c[0] / q * ds; y += dir * c[1] / q * ds; if (flowInside(s.b, x, y)) break; t += ds / q; L.push(x, y, t);
  }
  return L;
}

// 받음각을 키우면 흐름이 뒷전부터 떨어져 나간다. 붙어 있는 자리의 비율 f (1 = 뒷전까지 다 붙음, 0 = 앞전부터 다 떨어짐) 를 받음각(°)으로 어림하는 식 (Leishman–Beddoes)
//   a1 = f 가 0.7 로 줄어드는 받음각, s1·s2 = 그 앞과 뒤에서 f 가 바뀌는 빠르기
const stallF = (deg, a1, s1, s2) => { const a = Math.abs(deg); return a <= a1 ? 1 - .3 * Math.exp((a - a1) / s1) : .04 + .66 * Math.exp((a1 - a) / s2); };
// 흐름이 f 만큼만 붙어 있을 때 양력이 줄어드는 비율 (Kirchhoff 의 자유 유선 이론)
const stallK = f => ((1 + Math.sqrt(f)) / 2) ** 2;
// 날개 단면이 흐름을 놓치기 시작하는 받음각. 여객기 날개 단면이 실제 비행 조건에서 보이는 값에 맞췄다 (양력 계수가 1.5 쯤에서 꺾인다)
const FOIL_STALL = { a1: 15, s1: 2.6, s2: 1.6 };
// 받음각 deg(°) 에서 단면 둘레의 흐름. 떨어져 나간 자리가 있으면 그것까지 넣어서 푼다. f = 붙어 있는 비율, cl0 = 다 붙어 있다고 쳤을 때의 양력 계수
function foilFlow(b, deg, st = FOIL_STALL) {
  const al = deg * D2R, f = stallF(deg, st.a1, st.s1, st.s2), s = flowSolve(b, al); s.f = f; s.cl0 = s.cl; if (f > .995) return s;
  const q = flowSolve(b, al, { cl: s.cl * stallK(f), xs: Math.max(f, .03) }); q.f = f; q.cl0 = s.cl; return q;
}

// ② 비행기 전체. 단위는 m, kg, s, N. 받음각과 각도는 도(°)
//    여기 있는 숫자 가운데 "맞춘 값" 이라고 적은 것은 공개된 실제 속도·무게에서 거꾸로 셈해 맞춘 것이다. 출처와 견줄 범위는 tests/lift.mjs 에 있다
const G0 = 9.80665, KT = 1852 / 3600, FT = .3048;
// 국제 표준 대기: 높이 h(m) 에서의 기온(K)·기압(Pa)·공기의 밀도(kg/m³)·소리의 빠르기(m/s). 11km 까지는 1km 에 6.5° 씩 식고, 그 위로는 영하 56.5° 로 고르다
function isa(h) {
  const T = h < 11000 ? 288.15 - .0065 * h : 216.65, p = h < 11000 ? 101325 * (T / 288.15) ** 5.25588 : 22632.06 * Math.exp(-(h - 11000) / 6341.62);
  return { T, p, rho: p / (287.053 * T), a: Math.sqrt(1.4 * 287.053 * T) };
}
const AERO = {
  S: A320.wing.area, AR: A320.span ** 2 / A320.wing.area,    // 날개의 기준 넓이(m²)와 가로세로비
  sweep: 22.5,                                               // 시위 한가운데를 이은 선이 뒤로 젖혀진 각 (모델의 날개에서 잰 값. 시위의 1/4 선으로는 25°)
  body: 1.08,                                                // 몸통과 꼬리날개가 보태는 양력 (날개만 셈한 기울기에 곱한다. 어림)
  // 날개 모양에 따른 양력 곡선: flap = 플랩을 편 정도 (act.flap 과 같은 값). k = 기울기가 늘어나는 비율 (플랩이 뒤로 나가며 날개가 넓어진다)
  //   a0 = 양력이 0 이 되는 받음각 (플랩을 펴면 곡선이 왼쪽 위로 옮겨 간다), a1 = 흐름이 떨어져 나가기 시작하는 받음각 (슬랫을 내밀면 더 세워도 버틴다. 플랩을 많이 펴면 조금 일찍 놓친다). 모두 맞춘 값
  cfg: [{ flap: 0, k: 1, a0: -1.8, a1: 15.5 }, { flap: .3, k: 1.05, a0: -7, a1: 18.5 }, { flap: 1, k: 1.2, a0: -11.5, a1: 17.6 }],
  s1: 1.5, s2: 2.5,                                          // 흐름이 떨어져 나가는 빠르기 (stallF 의 s1, s2). 날개 전체는 단면 하나보다 완만하게 꺾인다
  cd0: .0185, k: .038,                                       // 항력: 양력이 없을 때의 항력 계수와, 양력을 만드는 값으로 치르는 항력의 계수 (CD = cd0 + k·CL²)
  cdFlap: .04, cdGear: .020, cdSpoil: .18,                   // 플랩을 다 폈을 때, 바퀴를 내렸을 때, 땅에서 스포일러를 다 세웠을 때 늘어나는 항력 계수 (어림. 자료마다 차이가 크다)
  spoil: .6,                                                 // 땅에서 스포일러를 다 세우면 사라지는 양력의 비율 (어림)
  thrust: 120640, engines: 2,                                // 엔진 하나가 서 있을 때 내는 가장 큰 힘 (N). LEAP-1A26 의 이륙 추력
  mTO: 66000, mCR: 65000, mLD: 63000,                        // 두 시간쯤 나는 날의 무게 (kg): 뜰 때, 가는 동안, 내릴 때
  flapTO: .3, flapLD: 1,                                     // 뜰 때와 내릴 때 플랩을 펴는 정도
  cruise: { M: .78, h: 37000 * FT },                         // 가는 동안의 빠르기(마하)와 높이
  mu: .02,                                                   // 바퀴가 구를 때의 마찰 계수
};
// 양력 곡선의 기울기 (1° 에 늘어나는 양력 계수). 날개가 길쭉할수록, 덜 젖혀질수록, 빠를수록(마하 M) 가파르다 (Helmbold 식을 젖힌 날개와 압축성까지 넓힌 DATCOM 식)
function liftSlope(M = .2) {
  const A = AERO.AR, b2 = 1 - M * M, kap = .95, t = Math.tan(AERO.sweep * D2R);   // kap = 단면의 기울기를 2π 로 나눈 값
  return 2 * Math.PI * A / (2 + Math.sqrt(4 + A * A * (b2 + t * t) / (kap * kap))) * AERO.body * D2R;
}
// 플랩을 flap 만큼 폈을 때의 양력 곡선 값들 (cfg 의 세 점 사이를 잇는다)
function liftCfg(flap) { const c = AERO.cfg; let i = 1; while (i < c.length - 1 && flap > c[i].flap) i++; const a = c[i - 1], b = c[i], f = clamp((flap - a.flap) / (b.flap - a.flap)); return { k: lerp(a.k, b.k, f), a0: lerp(a.a0, b.a0, f), a1: lerp(a.a1, b.a1, f) }; }
// 양력 계수. deg = 받음각(몸통이 바람과 이루는 각), flap = 플랩, M = 마하, sp = 스포일러. 받음각이 커지면 흐름이 떨어져 나가며 꺾인다 (날개 단면과 같은 stallF·stallK)
function liftCoef(deg, flap = 0, M = .2, sp = 0) { const c = liftCfg(flap); return liftSlope(M) * c.k * (deg - c.a0) * stallK(stallF(deg, c.a1, AERO.s1, AERO.s2)) * (1 - AERO.spoil * sp); }
// 가장 큰 양력 계수와 그때의 받음각 (실속 직전)
function liftMax(flap = 0, M = .2) { let cl = 0, deg = 0; for (let a = 5; a <= 25; a += .05) { const c = liftCoef(a, flap, M); if (c > cl) { cl = c; deg = a; } } return { cl, deg }; }
// 양력 계수 cl 을 내는 받음각 (실속 전의 것)
function alphaFor(cl, flap = 0, M = .2) { let lo = -6, hi = liftMax(flap, M).deg; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (liftCoef(m, flap, M) < cl) lo = m; else hi = m; } return (lo + hi) / 2; }
// 항력 계수. 받음각 deg 를 주면, 흐름이 떨어져 나간 만큼 (1 − f) 기울인 판자가 받는 항력 2·sin²α 를 더한다 (실속하면 양력은 줄어도 항력은 크게 는다)
function dragCoef(cl, flap = 0, gear = 0, sp = 0, deg) {
  const sep = deg === undefined ? 0 : (1 - stallF(deg, liftCfg(flap).a1, AERO.s1, AERO.s2)) * 2 * Math.sin(deg * D2R) ** 2;
  return AERO.cd0 + AERO.k * cl * cl + AERO.cdFlap * flap + AERO.cdGear * gear + AERO.cdSpoil * sp + sep;
}
// 양력과 항력은 같은 꼴이다: ½ × 공기의 밀도 × 빠르기² × 날개 넓이 × 계수
const airForce = (rho, V, c) => .5 * rho * V * V * AERO.S * c;
// 무게 m(kg) 을 양력 계수 cl 로 받치려면 필요한 빠르기 (m/s)
const speedFor = (m, cl, rho = 1.225) => Math.sqrt(2 * m * G0 / (rho * AERO.S * cl));
// 엔진 둘이 낼 수 있는 가장 큰 힘 (N). 높이 올라가 공기가 옅어질수록, 빨리 날수록 줄어든다 (바이패스비가 큰 터보팬의 어림식, Mattingly 「Aircraft Engine Design」)
function thrustMax(V = 0, h = 0) { const q = isa(h), M = V / q.a; return AERO.engines * AERO.thrust * q.p / 101325 * (1 + .2 * M * M) ** 3.5 * (1 - .49 * Math.sqrt(M)); }
// 가는 동안 (순항): 양력 = 무게, 추력 = 항력
function cruise(m = AERO.mCR) {
  const q = isa(AERO.cruise.h), M = AERO.cruise.M, V = M * q.a, cl = m * G0 / (.5 * q.rho * V * V * AERO.S), cd = dragCoef(cl), D = airForce(q.rho, V, cd);
  return { V, M, h: AERO.cruise.h, rho: q.rho, cl, cd, deg: alphaFor(cl, 0, M), L: m * G0, D, LD: cl / cd, T: D, Tmax: thrustMax(V, AERO.cruise.h) };
}
// 뜰 때: 서 있다가 엔진을 끝까지 올리고 달린다. vr 에서 기수를 들기 시작해 (처음 1초 동안 점점 빨리) 1초에 3° 씩 든다. 양력이 무게를 넘는 순간 바퀴가 땅을 떠난다
//   돌려주는 값: vs = 실속 속도, v2 = 떠서 지켜야 하는 가장 낮은 속도(1.13 × vs), vr = 기수를 드는 속도, vlof·deg = 바퀴가 떠나는 속도와 그때의 받음각, run·time = 그때까지 달린 거리와 시간, lift = 기수를 들기 시작해서 뜰 때까지의 시간
function takeoff(m = AERO.mTO, flap = AERO.flapTO) {
  const rho = 1.225, vs = speedFor(m, liftMax(flap).cl, rho), v2 = 1.13 * vs, vr = v2 - 3 * KT, W = m * G0, dt = .02; let V = 0, x = 0, t = 0, deg = 0, tr = -1;
  for (; t < 120; t += dt) {
    const cl = liftCoef(deg, flap), L = airForce(rho, V, cl); if (L >= W) break;
    V += (thrustMax(V, 0) - airForce(rho, V, dragCoef(cl, flap, 1)) - AERO.mu * (W - L)) / m * dt; x += V * dt; if (V >= vr) { if (tr < 0) tr = t; deg = Math.min(deg + 3 * Math.min(1, t - tr) * dt, 12.5); }
  }
  return { vs, v2, vr, vlof: V, deg, run: x, time: t, lift: t - tr };
}
// 내릴 때: 플랩을 다 펴고 실속 속도의 1.23 배에 5노트를 더한 빠르기로 다가온다
function landing(m = AERO.mLD, flap = AERO.flapLD) {
  const rho = 1.225, vs = speedFor(m, liftMax(flap).cl, rho), vls = 1.23 * vs, vapp = vls + 5 * KT, cl = m * G0 / (.5 * rho * vapp * vapp * AERO.S);
  return { vs, vls, vapp, cl, deg: alphaFor(cl, flap), LD: cl / dragCoef(cl, flap, 1) };
}

// 엔진 하나 (CFM LEAP-1A26). 엔진은 공기를 뒤로 던지고, 그 반작용으로 앞으로 나아간다: 미는 힘 = 1초에 지나가는 공기의 무게 × 빨라진 만큼
//   들어온 공기의 대부분(바이패스)은 팬만 지나 바깥 길로 빠져나가고, 조금만 가운데(코어)로 들어가 눌리고 타서 터빈을 돌린다. 터빈이 팬을 돌린다
//   mdot·vCore 는 제작사가 밝히지 않은 값이라, 공개된 추력·바이패스비·팬 압력비에서 어림한 것이다 (서서 이륙 추력을 낼 때)
//   vFan (바깥 길의 공기가 나가는 빠르기) 은 두 흐름이 내는 힘을 더하면 인증된 이륙 추력이 되도록 정한다 (약 247m/s)
const ENGINE = { thrust: AERO.thrust, fan: 1.98, blades: 18, bpr: 11, mdot: 465, vCore: 400, n1: 3856, n2: 16645, idle: .2 };
ENGINE.vFan = (ENGINE.thrust - ENGINE.mdot / (ENGINE.bpr + 1) * ENGINE.vCore) / (ENGINE.mdot * ENGINE.bpr / (ENGINE.bpr + 1));
// 레버를 lever(0~1) 만큼 밀었을 때: n = 팬이 도는 빠르기(가장 빠를 때를 1 로), 공기의 양과 내뿜는 빠르기가 모두 n 을 따른다고 보면 미는 힘은 n² 을 따른다 (어림)
function engineAt(lever = 1) {
  const E = ENGINE, n = lerp(E.idle, 1, clamp(lever)), mdot = E.mdot * n, mFan = mdot * E.bpr / (E.bpr + 1), mCore = mdot - mFan, fFan = mFan * E.vFan * n, fCore = mCore * E.vCore * n;
  return { n, mdot, mFan, mCore, vFan: E.vFan * n, vCore: E.vCore * n, fFan, fCore, thrust: fFan + fCore, share: fFan / (fFan + fCore), rpm1: E.n1 * n, rpm2: E.n2 * lerp(.6, 1, clamp(lever)) };
}
