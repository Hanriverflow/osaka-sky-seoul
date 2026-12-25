// ---------------------------------------------------------------------
//  비행기: Airbus A320neo (단위 m 로 만들고 0.001 배). 기수 −Z, 오른쪽 날개 +X
//  앞에서 scene 과 gift(이름·탄 날), 치수와 부품표(A320, PARTS)가 정해져 있어야 한다
// ---------------------------------------------------------------------
const LEN = A320.len, plane = new THREE.Group(), body = new THREE.Group(); plane.add(body); plane.rotation.order = 'YXZ'; body.scale.setScalar(.001); scene.add(plane);
const canv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const LS = HQ ? 2 : 1, liv = canv(4096 * LS, 1024 * LS), livE = canv(2048, 512), livT = new THREE.CanvasTexture(liv), livET = new THREE.CanvasTexture(livE);
for (const t of [livT, livET]) { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; }
const PX = 4096 / LEN, PY = 1024 / 12.71;     // 몸통 둘레가 12.71m. 옆면 그림의 세로 좌표는 몸통 옆 한가운데에서 아래로 잰 겉면 길이(m)
function crane(c, s) {                          // 종이학 문양
  const P = (a, f) => { c.fillStyle = f; c.beginPath(); a.forEach(([x, y], i) => i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s)); c.closePath(); c.fill(); };
  P([[-.1, .1], [.28, .12], [.08, .42]], '#fff'); P([[-.1, .1], [.08, .42], [-.62, -.32]], '#ffe9da'); P([[.28, .12], [.08, .42], [.66, -.42]], '#ffdcc8');
  P([[-.62, -.32], [-.5, -.24], [-.82, -.12]], '#fff'); P([[-.06, .12], [.2, .14], [.3, -.78]], '#fff'); P([[-.06, .12], [.1, .2], [-.24, -.6]], '#ffe2d2');
}
const regNo = () => { const n = gift.name.trim(), a = /^[a-z ]+$/i.test(n) ? n.replace(/ /g, '').toUpperCase().slice(0, 6) : 'KIX'; return `${a}-${gift.date ? gift.date.slice(5, 7) + gift.date.slice(8, 10) : 'ICN'}`; };
function paintLivery() {
  const c = liv.getContext('2d'), e = livE.getContext('2d'), r = rng(12); c.setTransform(LS, 0, 0, LS, 0, 0); e.setTransform(.5, 0, 0, .5, 0, 0);
  c.fillStyle = '#f7f6f2'; c.fillRect(0, 0, 4096, 1024); e.fillStyle = '#14161c'; e.fillRect(0, 0, 4096, 1024);
  for (const side of ['R', 'L']) {
    // 옆면 좌표: 왼쪽은 기수→꼬리, 오른쪽은 꼬리→기수 순서로 읽힌다. (m, m)
    const set = g => { const k = g === e ? .5 : LS; if (side === 'L') g.setTransform(PX * k, 0, 0, -PY * k, 0, 768 * k); else g.setTransform(-PX * k, 0, 0, PY * k, 4096 * k, 256 * k); };
    const X = m => side === 'L' ? m : LEN - m; set(c); set(e);           // m = 기수에서의 거리
    const wave = (m, k = 0) => 1.32 + k - .22 * Math.sin(m * .16) - 3. * smooth(17, 36.5, m);
    const gr = c.createLinearGradient(X(0), 0, X(LEN), 0); gr.addColorStop(0, '#ffab80'); gr.addColorStop(.42, '#ef6a4c'); gr.addColorStop(.8, '#cf4a63'); gr.addColorStop(1, '#7d4b9c');
    c.fillStyle = gr; c.beginPath(); c.moveTo(X(0), 1.25); for (let m = 0; m <= LEN; m += .25) c.lineTo(X(m), wave(m)); c.lineTo(X(LEN), 3.35); c.lineTo(X(0), 3.35); c.closePath(); c.fill();
    for (const [k, w, col] of [[-.27, .13, '#ffd2a4'], [-.5, .055, '#f3a27f']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let m = 0; m <= LEN; m += .25) c.lineTo(X(m), wave(m, k)); c.stroke(); }
    // 꼬리로 날아가는 작은 종이학들
    for (const [m, y, s, a] of [[20.6, .36, .42, -.1], [24.2, -.12, .55, -.24], [26.3, -.3, .5, -.12], [27.9, .5, .72, -.3], [31, .1, .62, -.42]]) { c.save(); c.translate(X(m), y + (m > 25 ? .9 : .7)); c.rotate(side === 'L' ? a : a); crane(c, s); c.restore(); }
    // 패널 이음새, 리벳
    c.strokeStyle = 'rgba(40,48,66,.17)'; c.lineWidth = .014; for (let m = 3.6; m < LEN - 2.4; m += 1.86) { c.beginPath(); c.moveTo(X(m), -3.3); c.lineTo(X(m), 3.3); c.stroke(); } for (const y of [-2.45, -1.35, .98, 2.15]) { c.beginPath(); c.moveTo(X(4), y); c.lineTo(X(LEN - 3.4), y); c.stroke(); }
    c.fillStyle = 'rgba(40,48,66,.13)'; for (let m = 3.6; m < LEN - 2.4; m += 1.86) for (let y = -3.2; y < 3.3; y += .13) { c.fillRect(X(m) - .06, y, .018, .018); c.fillRect(X(m) + .045, y, .018, .018); }
    for (let i = 0; i < 26; i++) { const m = 5 + r() * 27.5, y = 1.5 + r() * 1.6; c.strokeStyle = 'rgba(40,48,66,.22)'; c.lineWidth = .016; c.strokeRect(X(m), y, .22 + r() * .5, .16 + r() * .3); }
    for (let i = 0; i < 50; i++) { const m = 11 + r() * 22, y = 1.9 + r() * 1.3; c.fillStyle = `rgba(52,34,34,${.035 * r()})`; c.fillRect(X(m), y, (side === 'L' ? 1 : -1) * (.6 + r() * 2.6), .02 + r() * .05); }
    // 창: 비상구 둘에 하나씩, 그 앞으로 15개, 뒤로 25개
    const E = A320.exits, WP = A320.winPitch, W0 = -.955, wins = [...Array.from({ length: 15 }, (_, k) => E[0].st - WP * (15 - k)), ...E.map(d => d.st), ...Array.from({ length: 25 }, (_, k) => E[1].st + WP * (k + 1))];
    wins.forEach((m, i) => {
      c.fillStyle = '#c9cdd3'; c.beginPath(); c.roundRect(X(m) - .165, W0, .33, .47, .14); c.fill(); c.fillStyle = '#8d949f'; c.beginPath(); c.roundRect(X(m) - .14, W0 + .025, .28, .42, .125); c.fill();
      const g = c.createLinearGradient(0, W0 + .06, 0, W0 + .42); g.addColorStop(0, '#0d141f'); g.addColorStop(1, '#27364b'); c.fillStyle = g; c.beginPath(); c.roundRect(X(m) - .115, W0 + .05, .23, .37, .105); c.fill();
      if ((i * 7 + (side === 'L' ? 3 : 0)) % 5 === 0) { c.fillStyle = 'rgba(226,222,212,.85)'; c.beginPath(); c.roundRect(X(m) - .115, W0 + .05, .23, .15 + (i % 3) * .07, .07); c.fill(); }
      const on = (Math.sin(i * 12.9898 + (side === 'L' ? 1 : 5)) * 43758.5) % 1; e.fillStyle = Math.abs(on) > .22 ? '#ffcf8e' : '#4a3318'; e.beginPath(); e.roundRect(X(m) - .115, W0 + .05, .23, .37, .105); e.fill(); });
    // 타는 문 둘과 날개 위 비상구 둘. 화물문 셋은 오른쪽에만 있다
    for (const d of [...A320.doors, ...E]) { const big = d.h > 1.5, w = d.w / 2 + .03, y0 = big ? -1.62 : -1.2, h = big ? 2.02 : 1.27; c.strokeStyle = 'rgba(70,78,94,.75)'; c.lineWidth = .03; c.beginPath(); c.roundRect(X(d.st) - w, y0, w * 2, h, .14); c.stroke(); if (big) { c.fillStyle = '#1b2536'; c.beginPath(); c.roundRect(X(d.st) - .08, -.84, .16, .22, .07); c.fill(); c.fillStyle = 'rgba(70,78,94,.8)'; c.fillRect(X(d.st) + (side === 'L' ? .12 : -.3), -.25, .18, .07); } }
    c.strokeStyle = 'rgba(40,46,62,.62)'; c.lineWidth = .028; if (side === 'R') for (const d of A320.cargo) c.strokeRect(X(d.st) - d.w / 2, d.h > 1 ? .54 : 1.02, d.w, d.h > 1 ? 1.57 : .93);
    // 이름, 등록번호
    const label = gift.name.trim() ? `${gift.name.trim()}호` : '하늘길'; c.fillStyle = '#22305a'; c.font = '700 1.05px "Gowun Batang", AppleMyungjo, serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.save(); c.translate(X(10.2), -1.22); const w = c.measureText(label).width; if (w > 6.4) c.scale(6.4 / w, 1); c.fillText(label, 0, 0); c.restore(); c.font = '700 .5px Arial, sans-serif'; c.fillStyle = '#fff'; c.fillText(regNo(), X(31.2), -.4);
    c.fillStyle = 'rgba(40,48,66,.7)'; for (const [m, y] of [[2.9, .42], [3.25, .62], [2.5, .75]]) { c.beginPath(); c.arc(X(m), y, .05, 0, 7); c.fill(); }
  }
  livT.needsUpdate = livET.needsUpdate = true;
}
// 판금이 아주 조금 울렁이는 느낌. 하늘이 비칠 때 진짜 금속판처럼 보인다
const wavy = (m, amp = 1) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 q=vOb*vec3(2.1,2.1,1.69); vec3 k=vec3(sin(q.z*2.+sin(q.y*1.7)),sin(q.z*2.6+q.y*1.3),sin(q.y*2.4+q.x*1.9))*${(.0065 * amp).toFixed(5)}; normal=normalize(normal+k); }`).replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;'); }; m.customProgramCacheKey = () => 'wavy' + amp; return m; };
const paint = (color, o = {}) => wavy(new THREE.MeshPhysicalMaterial({ color, roughness: .36, metalness: 0, clearcoat: 1, clearcoatRoughness: .07, side: THREE.DoubleSide, ...o }));
const matBody = paint('#fff', { map: livT, emissive: '#fff', emissiveMap: livET, emissiveIntensity: 0, side: THREE.FrontSide });
const wingC = canv(1024, 2048), wingT = new THREE.CanvasTexture(wingC); wingT.colorSpace = THREE.SRGBColorSpace; wingT.anisotropy = 16;
{ const c = wingC.getContext('2d'), r = rng(8), W = 1024, H = 2048, Y = x => H - x / 18.4 * H; c.fillStyle = '#c3c8cf'; c.fillRect(0, 0, W, H); c.fillStyle = '#b3b9c2'; c.fillRect(150, 0, 480, H); c.fillStyle = '#cbd0d7'; c.fillRect(630, 0, 394, H);
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() < .5 ? '70,78,92' : '240,242,246'},${.05 * r()})`; c.fillRect(r() * W, r() * H, 20 + r() * 160, 1 + r() * 7); }
  c.strokeStyle = 'rgba(48,56,70,.5)'; c.lineWidth = 2; for (const x of [150, 300, 455, 630, 812]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } c.lineWidth = 1.4; for (let x = 1.6; x < 17; x += .74) { c.beginPath(); c.moveTo(150, Y(x)); c.lineTo(812, Y(x)); c.stroke(); }
  c.fillStyle = 'rgba(48,56,70,.4)'; for (let x = 1.7; x < 17; x += .09) for (const q of [156, 294, 306, 449, 461, 624]) c.fillRect(q, Y(x), 2.4, 2); c.strokeStyle = 'rgba(48,56,70,.35)'; for (let x = 2.2; x < 16; x += .74) { c.beginPath(); c.ellipse(226, Y(x), 24, 26, 0, 0, 7); c.stroke(); }
  c.strokeStyle = '#8e2f2a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(640, Y(2.2)); c.lineTo(640, Y(13.9)); c.stroke(); c.save(); c.translate(690, Y(6)); c.rotate(Math.PI / 2); c.fillStyle = 'rgba(120,34,30,.8)'; c.font = '700 22px Arial'; for (let i = 0; i < 6; i++) c.fillText('NO STEP', i * 210 - 500, 0); c.restore(); }
const matWing = paint('#fff', { map: wingT, roughness: .5, metalness: .1, clearcoat: .45, clearcoatRoughness: .25 }), matGrey = paint('#c6cbd2', { roughness: .48, clearcoat: .4, clearcoatRoughness: .25 }), matMetal = new THREE.MeshStandardMaterial({ color: '#cfd4db', roughness: .2, metalness: 1, side: THREE.DoubleSide }), matSteel = new THREE.MeshStandardMaterial({ color: '#8d9299', roughness: .38, metalness: .9, side: THREE.DoubleSide });
const matDark = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: .62, side: THREE.DoubleSide }), matTyre = new THREE.MeshStandardMaterial({ color: '#191a1c', roughness: .88 }), matCoral = paint('#e8593b'), matWhite = paint('#f7f6f2'), matSeam = new THREE.MeshStandardMaterial({ color: '#a9acb0', roughness: .7, side: THREE.DoubleSide });
// 지금 만드는 조각이 부품표의 어느 부품인지, 몇째 것인지 적어 둔다 (조각마다 userData.part, userData.unit)
let PART = 'fuselage', UNIT = ''; const part = (id, unit = '') => { PART = id; UNIT = String(unit); };
const put3 = (g, mat, parent = body) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.part = PART; m.userData.unit = UNIT; parent.add(m); return m; };
const geoOf = (p, uv, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
// 몸통의 단면: [st, 반폭, 중심 높이, 반높이]. 기수와 꼬리의 모양은 도면에서 잰 값
const FUS = [[0, .02, -.7, .02], [.03, .16, -.7, .17], [.15, .34, -.7, .36], [.5, .68, -.73, .69], [1, 1, -.66, .96], [2, 1.42, -.35, 1.5], [3, 1.68, -.2, 1.8], [4, 1.84, -.075, 1.975], [5, 1.94, -.01, 2.05], [6, 1.975, 0, 2.07], [6.6, 1.975, 0, 2.07],
  [22.9, 1.975, 0, 2.07], [23.5, 1.975, 0, 2.07], [25.2, 1.975, .06, 2.01], [27.2, 1.97, .185, 1.885], [29.2, 1.82, .385, 1.685], [31.2, 1.46, .6, 1.47], [33.2, 1.09, .825, 1.225], [35.25, .93, 1.005, .875], [36.25, .64, 1.085, .665], [37.26, .3, 1.18, .4], [LEN, .2, 1.225, .275]];
const fusAt = st => { let i = 1; while (i < FUS.length - 1 && st > FUS[i][0]) i++; const p = FUS[Math.max(0, i - 2)], a = FUS[i - 1], b = FUS[i], q = FUS[Math.min(FUS.length - 1, i + 1)], h = b[0] - a[0], f = (st - a[0]) / h, r = [];
  for (const k of [1, 2, 3]) { const m0 = i > 1 ? (b[k] - p[k]) / (b[0] - p[0]) * h : (b[k] - a[k]), m1 = i < FUS.length - 1 ? (q[k] - a[k]) / (q[0] - a[0]) * h : (b[k] - a[k]), f2 = f * f, f3 = f2 * f; r.push((2 * f3 - 3 * f2 + 1) * a[k] + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * b[k] + (f3 - f2) * m1); } return r; };   // → [반폭, 중심 높이, 반높이]
(function fuselage() {
  const sts = []; for (let i = 0; i <= 36; i++) sts.push(6.6 * (i / 36) ** 1.9); for (let i = 1; i <= 16; i++) sts.push(6.6 + 16.3 * i / 16); for (let i = 1; i <= 32; i++) sts.push(22.9 + (LEN - 22.9) * i / 32);
  // 도색은 각도가 아니라 높이에 맞춰 입힌다. 기수와 꼬리에서 몸통이 가늘어져도 창과 줄무늬가 같은 높이로 곧게 이어진다
  const M = 72, p = [], uv = [], ix = [], HH = A320.fusH / 2;
  sts.forEach((st, i) => { const [w, y, h] = fusAt(st); for (let j = 0; j <= M; j++) { const a = j / M * 2 * Math.PI, v = Math.acos(clamp((y + h * Math.cos(a)) / HH, -1, 1)) / (2 * Math.PI); p.push(w * Math.sin(a), y + h * Math.cos(a), ST(st)); uv.push(st / LEN, j * 2 <= M ? v : 1 - v); if (i && j) { const q = i * (M + 1) + j; ix.push(q, q - M - 2, q - 1, q, q - M - 1, q - M - 2); } } });
  const g = geoOf(p, uv, ix), nr = g.attributes.normal; const c = 40 * (M + 1) + 18; if (nr.getX(c) * p[c * 3] < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  for (let i = 0; i < sts.length; i++) { const a = i * (M + 1), b = a + M, x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z) || 1; nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l); }
  part('fuselage'); put3(g, matBody);
  // 날개와 몸통이 만나는 배 부분의 볼록한 덮개
  const q = [], qu = [], qi = [], NZ2 = 40, NA = 36, z0 = ST(10.6), z1 = ST(21.8); for (let i = 0; i <= NZ2; i++) { const z = lerp(z0, z1, i / NZ2), b = smooth(z0, z0 + 3.2, z) * (1 - smooth(z1 - 4.4, z1, z)); for (let j = 0; j <= NA; j++) { const a = Math.PI + lerp(-1.6, 1.6, j / NA), e = Math.abs(a - Math.PI), k = smooth(1.6, .8, e), rr = 1.96 + b * k * lerp(.14, .5, smooth(.2, 1, e) * smooth(1.5, 1.05, e)); q.push(rr * Math.sin(a) * (1 + .05 * b * k), rr * 1.048 * Math.cos(a), z); qu.push(z / LEN + .5, a / (2 * Math.PI)); if (i && j) { const n = i * (NA + 1) + j; qi.push(n, n - 1, n - NA - 2, n, n - NA - 2, n - NA - 1); } } }
  const bg = geoOf(q, qu, qi); if (bg.attributes.normal.getY(20 * (NA + 1) + 18) > 0) { bg.index.array.reverse(); bg.computeVertexNormals(); } part('belly'); put3(bg, matBody);
})();
// 조종실 창: 몸통 겉면에서 살짝 띄운 유리 여섯 장. 꼭짓점은 [st, 높이] 이고, 높이가 없으면 몸통 맨 위의 가운데 기둥 옆이다 (도면에서 잰 값)
{ const glass = new THREE.MeshPhysicalMaterial({ color: '#0a0f17', roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }), matMask = new THREE.MeshStandardMaterial({ color: '#15181d', roughness: .5, side: THREE.DoubleSide }), N = 8;
  const patch = (C, s, lift, k, mat) => { const P = C.map(([st, y]) => { const [, yc, h] = fusAt(st); return [st, y === undefined ? .035 : Math.acos(clamp((y - yc) / h, -1, 1))]; }), mid = [0, 1].map(i => (P[0][i] + P[1][i] + P[2][i] + P[3][i]) / 4), Q = P.map(q => q.map((v, i) => mid[i] + (v - mid[i]) * k)), p = [], uv = [], ix = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N, v = j / N, st = lerp(lerp(Q[0][0], Q[3][0], u), lerp(Q[1][0], Q[2][0], u), v), a = lerp(lerp(Q[0][1], Q[3][1], u), lerp(Q[1][1], Q[2][1], u), v), [w, yc, h] = fusAt(st); p.push(s * (w + lift) * Math.sin(a), yc + (h + lift) * Math.cos(a), ST(st)); uv.push(u, v); if (i && j) { const n = i * (N + 1) + j; ix.push(n, n - 1, n - N - 2, n, n - N - 2, n - N - 1); } }
    put3(geoOf(p, uv, ix), mat); };
  // 창을 두른 검은 띠. 아랫변과 윗변을 [st, 높이] 로 적고, 높이가 없으면 몸통 맨 위의 가운데다. 뒤쪽 끝은 둥글다
  const LOW = [[1.22], [1.83, .36], [2.6, .29], [3.16, .32], [3.33, .42], [3.42, .6]], TOP = [[1.88], [2.2, 1.0], [2.62, 1.0], [3.02, 1.0], [3.28, .92], [3.42, .64]], ang = ([st, y]) => { const [, yc, h] = fusAt(st); return [st, y === undefined ? 0 : Math.acos(clamp((y - yc) / h, -1, 1))]; };
  const mask = s => { const A = LOW.map(ang), B = TOP.map(ang), M = 6, n = (A.length - 1) * M, p = [], uv = [], ix = [], on = (E, i) => { const k = Math.min(E.length - 2, Math.floor(i / M)), t = i / M - k; return [lerp(E[k][0], E[k + 1][0], t), lerp(E[k][1], E[k + 1][1], t)]; };
    for (let i = 0; i <= n; i++) { const a = on(A, i), b = on(B, i); for (let j = 0; j <= N; j++) { const v = j / N, st = lerp(a[0], b[0], v), g = lerp(a[1], b[1], v), [w, yc, h] = fusAt(st); p.push(s * (w + .008) * Math.sin(g), yc + (h + .008) * Math.cos(g), ST(st)); uv.push(i / n, v); if (i && j) { const q = i * (N + 1) + j; ix.push(q, q - 1, q - N - 2, q, q - N - 2, q - N - 1); } } }
    put3(geoOf(p, uv, ix), matMask); };
  part('cockpit'); for (const s of [1, -1]) mask(s); for (const s of [1, -1]) for (const C of [[[1.3], [1.8], [2.18, .93], [1.88, .44]], [[1.93, .43], [2.23, .93], [2.55, .93], [2.55, .37]], [[2.61, .37], [2.61, .93], [3.12, .93], [3.25, .42]]]) patch(C, s, .018, .93, glass); }
const cosp = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (1 - Math.cos(i / n * Math.PI / 2 * (a > .3 ? 2 : 1))) / (a > .3 ? 2 : 1));
const ringFull = [...cosp(0, 1, 15).slice(0, -1).map(c => [c, up(c)]), [1, .0008], [1, -.0008], ...cosp(0, 1, 15).reverse().slice(1, -1).map(c => [c, lo(c)])];
const ringCut = [...cosp(0, .8, 13).map(c => [c, up(c)]), [.8, up(.8)], [.735, lo(.735)], ...cosp(0, .735, 12).reverse().slice(0, -1).map(c => [c, lo(c)])];
const ringFlap = [[.725, .0], [.728, up(.75) * .42], [.75, up(.75) * .72], [.79, up(.79) * .84], [.84, up(.84) * .98], [.9, up(.9)], [.95, up(.95)], [1, .0008], [1, -.0008], [.95, lo(.95)], [.9, lo(.9)], [.82, lo(.82)], [.75, lo(.75)], [.732, lo(.75) * .7]];
const ringSlat = [[.05, lo(.05)], [.028, lo(.028)], [.012, lo(.012)], [.003, lo(.003)], [0, 0], [.004, up(.004)], [.015, up(.015)], [.035, up(.035)], [.07, up(.07)], [.11, up(.11)], [.15, up(.15)]];
const ringCutAt = h => [...cosp(0, h, 13).map(c => [c, up(c)]), ...cosp(0, h, 12).reverse().slice(0, -1).map(c => [c, lo(c)])];   // 뒤쪽을 시위의 h 에서 잘라 낸 단면 (조종면이 들어갈 자리)
const ringCtl = h => [[h + .004, 0], [h + .008, up(h) * .55], [h + .03, up(h + .03) * .96], ...[.82, .9, .96].filter(c => c > h + .06).map(c => [c, up(c)]), [1, .0008], [1, -.0008], ...[.96, .9, .82].filter(c => c > h + .06).map(c => [c, lo(c)]), [h + .03, lo(h + .03) * .96], [h + .008, lo(h) * .55]];   // 경첩 뒤에 달리는 조종면의 단면
function loft(secs, ring, mat, mirror = 1, o = {}) {   // 단면 [x, y, 앞전z, 시위, 두께비] 을 이어 날개를 만든다
  const R = ring.length, p = [], uv = [], ix = [], P0 = o.pivot || [0, 0, 0], n = o.open ? R - 1 : R, off = o.off || 0;
  secs.forEach((s, i) => { const a = secs[Math.max(0, i - 1)], b = secs[Math.min(secs.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty), nx = -ty / l, ny = tx / l;
    ring.forEach(([c, t], j) => { const h = t * s[4] * s[3] + Math.sign(t) * off, x = s[0] + nx * h, y = s[1] + ny * h, z = s[2] + c * s[3] - (c < .01 ? off : 0); p.push(x * mirror - P0[0], y - P0[1], z - P0[2]); uv.push(...(o.uvf ? o.uvf(x, y, z) : [c, clamp(s[0] / 18.4)])); if (i && j < n) { const q = i * R + j, m = i * R + (j + 1) % R; ix.push(q, m, q - R, m, m - R, q - R); } }); });
  // 양 끝을 막는 뚜껑. 옆면과 점을 나눠 쓰면 모서리가 둥근 것으로 여겨 뚜껑이 검게 나오므로, 점을 따로 둔다
  if (!o.open) for (const [k, f] of [[(secs.length - 1) * R, 0], [0, 1]]) { const e = p.length / 3; p.push(...p.slice(k * 3, (k + R) * 3)); uv.push(...uv.slice(k * 2, (k + R) * 2)); for (let j = 1; j < R - 1; j++) f ? ix.push(e, e + j, e + j + 1) : ix.push(e, e + j + 1, e + j); }
  if (mirror < 0) ix.reverse(); const g = geoOf(p, uv, ix), nr = g.attributes.normal;
  // 뒷전은 종잇장처럼 얇아서 윗면과 아랫면의 방향이 서로 지워지고, 그러면 검은 점이 찍힌다. 뒷전의 점은 바로 앞 점과 같은 쪽을 보게 한다
  ring.forEach(([c, t], j) => { if (c < 1) return; const k = t > 0 ? j - 1 : j + 1; for (let i = 0; i < secs.length; i++) nr.setXYZ(i * R + j, nr.getX(i * R + k), nr.getY(i * R + k), nr.getZ(i * R + k)); });
  return put3(g, mat, o.parent);
}
// 날개의 단면: [몸통 중심에서의 거리, 높이, 앞전 z, 시위, 두께비]. 앞전은 곧은 선, 뒷전은 kink 에서 한 번 꺾이는 선이다
const wLE = x => A320.wing.rootLE + (x - A320.fusW / 2) * (A320.wing.tipLE - A320.wing.rootLE) / (A320.wing.tip - A320.fusW / 2);
const wTE = x => { const W = A320.wing, r = W.rootLE + W.rootChord; return x <= W.kink ? r : r + (x - W.kink) * (W.tipLE + W.tipChord - r) / (W.tip - W.kink); };
const WG = [[1.2, -1.2, .15], [A320.fusW / 2, -1.15, .14], [A320.wing.kink, -.75, .118], [11.5, -.22, .108], [A320.wing.tip, .4, .1]].map(([x, y, t]) => [x, y, ST(wLE(x)), wTE(x) - wLE(x), t]);
const wingAt = x => { let i = 1; while (i < WG.length - 1 && x > WG[i][0]) i++; const a = WG[i - 1], b = WG[i], f = (x - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], f)); };
const secsOf = (a, b) => [a, ...WG.map(w => w[0]).filter(x => x > a + .1 && x < b - .1), b].map(wingAt);
const finC = canv(1024, 1024), finT = new THREE.CanvasTexture(finC); finT.colorSpace = THREE.SRGBColorSpace; finT.anisotropy = 16;
{ const c = finC.getContext('2d'); c.scale(2, 2); const g = c.createLinearGradient(0, 512, 300, 0); g.addColorStop(0, '#7d4b9c'); g.addColorStop(.42, '#d9546c'); g.addColorStop(.8, '#f27c52'); g.addColorStop(1, '#ffb67c'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); c.globalAlpha = .1; c.strokeStyle = '#fff'; c.lineWidth = 2; for (let j = 0; j < 9; j++) for (let i = -1; i < 9; i++) for (const k of [14, 24, 34]) { c.beginPath(); c.arc(i * 68 + (j % 2) * 34, j * 62 + 40, k, Math.PI, 0); c.stroke(); } c.globalAlpha = 1; c.strokeStyle = 'rgba(30,20,50,.3)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(372, 512); c.lineTo(452, 0); c.stroke(); for (const y of [130, 260, 390]) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); } c.translate(286, 262); crane(c, 132); }
const matFin = paint('#fff', { map: finT, emissive: '#fff', emissiveMap: finT, emissiveIntensity: 0 }), fans = [], flaps = [], slats = [], spoil = [], ails = [], elevs = [], legs = [], wheels = [];
// 엔진의 옆모습 [반지름, 앞 끝에서 뒤로 잰 거리] (m). lip 입술 / cowl 덮개의 겉 / liner 덮개의 안쪽 벽 / core 가운데 통의 겉 / plug 배기구 한가운데의 뾰족한 마개
const NAC = { lip: [[.985, .62], [.98, .4], [1.0, .2], [1.04, .07], [1.1, 0], [1.17, .03], [1.225, .14], [1.255, .3]], cowl: [[1.255, .3], [1.3, .7], [1.325, 1.25], [1.32, 1.9], [1.28, 2.6], [1.2, 3.2], [1.13, 3.62], [1.1, 3.63], [1.12, 3.2]],
  liner: [[.985, .62], [1.0, 1.2], [.98, 2.2], [1.12, 3.2]], core: [[.9, 2.6], [.88, 3.4], [.76, 4.1], [.62, 4.62], [.6, 4.62], [.6, 3.9]], plug: [[.46, 4.1], [.4, 4.7], [.22, 5.2], [.02, 5.5]] };
const lathe = (pts, mat, par, seg = 56) => { const o = put3(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg), mat, par); o.rotation.x = Math.PI / 2; return o; };
const spinT = (() => { const c = canv(256, 256), g = c.getContext('2d'); g.fillStyle = '#23262d'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#eceae4'; g.lineWidth = 13; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 5.2, y = 250 - i / 60 * 190; g.lineTo(a / 6.283 * 256, y); } g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
const bladeG = (() => { const p = [], uv = [], ix = [], n = 9; for (let i = 0; i <= n; i++) { const f = i / n, r = lerp(.27, .985, f), tw = lerp(.5, 1.12, f), ch = lerp(.2, .36, Math.sin(f * 2.2)), sw = .07 * Math.sin(f * 3.1); for (const [k, e] of [[-.5, 0], [0, .018], [.5, 0]]) { const a = k * ch, s = Math.sin(tw), c = Math.cos(tw); p.push(a * s + e * c + sw * .3, r, a * c - e * s + sw); uv.push(k + .5, f); } if (i) { const q = i * 3; ix.push(q, q + 1, q - 3, q + 1, q - 2, q - 3, q + 1, q + 2, q - 2, q + 2, q - 1, q - 2); } } return geoOf(p, uv, ix); })();
const matBlade = new THREE.MeshStandardMaterial({ color: '#4a5059', roughness: .34, metalness: .75, side: THREE.DoubleSide });
// 경첩으로 도는 조각. secs: 단면들, c: 경첩이 놓이는 자리(시위의 비율). 첫 단면에서 끝 단면으로 가는 선이 돌림축이 된다
const mv = (m, secs, ring, mat, c, o = {}) => { const A = secs[0], B = secs[secs.length - 1], P = s => [s[0] * m, s[1], s[2] + c * s[3]], p0 = P(A), p1 = P(B), g = new THREE.Group(); g.position.set(...p0); body.add(g); loft(secs, ring, mat, m, { pivot: p0, parent: g, ...o }); return { g, p0: V(...p0), ax: V(...p1).sub(V(...p0)).normalize(), m, ch: A[3] }; };
// 수평 꼬리날개의 단면. 앞전과 뒷전이 곧은 선이다
const tAt = x => { const T = A320.tail, k = (x - T.rootX) / (A320.tailSpan / 2 - T.rootX), le = T.rootLE + k * T.sweep; return [x, .91 + x * .1, ST(le), lerp(T.rootTE, T.rootLE + T.sweep + T.tipChord, k) - le, .1]; };
for (const m of [1, -1]) {
  const S = m > 0 ? 'R' : 'L', W = A320.wing, tip = wingAt(W.tip);
  part('wing', S); loft([wingAt(1.2), wingAt(2)], ringFull, matWing, m); loft(secsOf(2, 14), ringCut, matWing, m); loft(secsOf(14, 16.2), ringCutAt(.7), matWing, m); loft([wingAt(16.2), tip], ringFull, matWing, m);
  part('sharklet', S); loft([[0, 0, 0, W.tipChord], [.58, .13, .36, 1.45], [1.02, .4, .74, 1.28], [1.28, .8, 1.15, 1.12], [1.43, 1.38, 1.65, .95], [1.54, 2.08, 2.26, .72], [A320.shark.w - .03, A320.shark.h, A320.shark.end - .5 - W.tipLE, .5]].map(([x, y, z, c]) => [tip[0] + x, tip[1] + y, tip[2] + z, c, .1]), ringFull, matCoral, m);
  part('stabilizer', S); loft([tAt(.2), tAt(1.15)], ringFull, matGrey, m); loft([tAt(1.15), tAt(A320.tailSpan / 2)], ringCutAt(.7), matGrey, m);
  part('elevator', S); elevs.push(mv(m, [tAt(1.15), tAt(A320.tailSpan / 2)], ringCtl(.7), matGrey, .7));
  part('flap', S + 1); flaps.push(mv(m, secsOf(2.05, 6.4), ringFlap, matWing, .735)); part('flap', S + 2); flaps.push(mv(m, secsOf(6.5, 13.95), ringFlap, matWing, .735));
  [[2.3, 5.6], [6.2, 9.1], [9.13, 11.7], [11.73, 14.2], [14.23, 16.1]].forEach(([a, b], i) => { part('slat', S + (i + 1)); slats.push(mv(m, secsOf(a, b), ringSlat, matMetal, 0, { open: 1, off: .014 })); });
  part('aileron', S); ails.push(mv(m, secsOf(14.05, 16.15), ringCtl(.7), matWing, .7));
  [[4.9, 6.35], [7.3, 8.9], [8.95, 10.5], [10.55, 12.1], [12.15, 13.8]].forEach(([a, b], i) => { part('spoiler', S + (i + 1)); const g = new THREE.Group(), A = wingAt(a), B = wingAt(b), P = (s, c, e) => V(s[0] * m, s[1] + up(c) * s[4] * s[3] + e, s[2] + c * s[3]), p0 = P(A, .61, .012), q = [P(A, .61, .012), P(A, .795, .012), P(B, .61, .012), P(B, .795, .012)].map(v => v.sub(p0)); g.position.copy(p0); body.add(g); const pp = [], uu = []; for (const [k, e] of [[0, 0], [1, 0], [2, 0], [3, 0], [0, -.03], [1, -.012], [2, -.03], [3, -.012]]) { pp.push(q[k].x, q[k].y + e, q[k].z); uu.push(k % 2 ? .79 : .61, (k < 2 ? a : b) / 18.4); } const ix = [0, 1, 2, 2, 1, 3, 4, 6, 5, 5, 6, 7, 1, 5, 3, 3, 5, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 6, 3, 7]; if (m < 0) ix.reverse(); put3(geoOf(pp, uu, ix).toNonIndexed(), matWing, g).geometry.computeVertexNormals(); spoil.push({ g, ax: q[2].clone().normalize(), m }); });
  A320.fairings.forEach((x, i) => { part('fairing', S + (i + 1)); const s = wingAt(x), o = put3(new THREE.SphereGeometry(1, 20, 14), matGrey); o.scale.set(.17, .22, x < 5 ? 1.6 : 1.3); o.position.set(x * m, s[1] - .17 - .012 * s[3], s[2] + s[3] * .84); o.rotation.x = .07; });
  // 엔진
  const e = new THREE.Group(); e.position.set(m * A320.engX, A320.engClear - A320.axisUp + 1.328, ST(A320.engFront)); body.add(e); part('nacelle', S);
  lathe(NAC.lip, matMetal, e); lathe(NAC.cowl, matWhite, e); lathe([[1.327, 1.18], [1.3275, 1.42]], matCoral, e); lathe(NAC.liner, matDark, e); lathe([[1.0, 1.5], [.02, 1.5]], matDark, e);
  part('nozzle', S); lathe(NAC.core, matSteel, e); lathe(NAC.plug, matSteel, e);
  part('nacelle', S); for (const [y, r] of [[1.0, 1.3136], [2.15, 1.3057]]) lathe([[r + .004, y - .014], [r + .004, y + .014]], matSeam, e);   // 덮개의 이음새. 더 가늘면 멀리서 점선처럼 끊겨 보인다
  part('fan', S); const fan = new THREE.Group(); fan.position.z = .98; for (let i = 0; i < 18; i++) { const b = put3(bladeG, matBlade, fan); b.rotation.z = i / 18 * 2 * Math.PI; b.receiveShadow = false; } const cone = put3(new THREE.LatheGeometry([[.31, .12], [.285, .0], [.23, -.16], [.14, -.32], [.05, -.42], [.004, -.44]].map(([r, z]) => new THREE.Vector2(r, z)), 32), new THREE.MeshStandardMaterial({ map: spinT, roughness: .4, side: THREE.DoubleSide }), fan); cone.rotation.x = Math.PI / 2; cone.castShadow = cone.receiveShadow = false; e.add(fan); fans.push(fan);
  part('pylon', S); const ps = new THREE.Shape([[.9, 1.24], [1.9, 1.5], [3, 1.56], [3.75, 1.44], [5.2, 1.3], [7.3, 1.25], [7.55, 1.08], [6.1, .62], [4.8, .5], [3.8, .8], [2.7, 1.06]].map(p => new THREE.Vector2(...p))), py = put3(new THREE.ExtrudeGeometry(ps, { depth: .16, bevelEnabled: true, bevelThickness: .1, bevelSize: .06, bevelSegments: 3 }), matGrey, e); py.rotation.y = -Math.PI / 2; py.position.set(.08, 0, 0);
  part('nacelle', S); const st = put3(new THREE.BoxGeometry(.02, .34, .85), matWhite, e); st.position.set(-m * 1.02, .98, 1.5); st.rotation.z = m * .82;
}
// 수직 꼬리날개와 방향키. 앞전과 뒷전은 도면에서 잰 곧은 선이고, 맨 위는 몸통 윗선에서 finTop 만큼 올라간다
const finUV = (x, y, z) => [clamp((z - ST(27.9)) / 9), clamp((y - 1.5) / 6.5)], fAt = y => { const le = 31 + (y - 3.3) * .843, te = 35.5 + (y - 2.07) * .213; return [0, y, ST(le), te - le, .1]; }, FTOP = A320.fusH / 2 + A320.finTop;
part('fin'); loft([fAt(1.45), fAt(2.45)], ringFull, matFin, 1, { uvf: finUV }); loft([fAt(2.45), fAt(FTOP)], ringCutAt(.67), matFin, 1, { uvf: finUV });
loft([[1.75, 27.6, .05], [2.1, 28.6, .06], [2.4, 29.5, .08], [2.75, 30.2, .1], [3.3, 31, .1]].map(([y, le, t]) => [0, y, ST(le), 31.5 + (y - 3.3) * .843 - le, t]), ringFull, matFin, 1, { uvf: finUV });   // 등줄기에서 비스듬히 올라오는 앞부분
part('rudder'); const rud = mv(1, [fAt(2.45), fAt(FTOP)], ringCtl(.67), matFin, .67, { uvf: finUV });
[[ST(9), 2.08, .34], [ST(16.5), 2.08, .3], [ST(8.6), -2.08, -.32], [ST(24), -2.03, -.3]].forEach(([z, y, h], i) => { part('antenna', i + 1); const s = Math.sign(h), a = put3(new THREE.ExtrudeGeometry(new THREE.Shape([[-.2, -s * .05], [.2, -s * .05], [.27, h], [.13, h]].map(q => new THREE.Vector2(...q))), { depth: .03, bevelEnabled: false }), matWhite); a.rotation.y = -Math.PI / 2; a.position.set(.015, y, z); });   // 뒤로 비스듬히 누운 날 모양
{ part('antenna', 5); const d = put3(new THREE.SphereGeometry(1, 24, 12), matWhite); d.scale.set(.42, .27, 1.25); d.position.set(0, 2.08, ST(21)); }
// 착륙 장치: 실제처럼 접혀 들어간다
for (const [x, z, r, y, W] of [[-A320.track / 2, ST(A320.noseGear + A320.wheelbase), .584, -1.05, A320.mainPair / 2], [A320.track / 2, ST(A320.noseGear + A320.wheelbase), .584, -1.05, A320.mainPair / 2], [0, ST(A320.noseGear), .381, -1.62, A320.nosePair / 2]]) {
  part(x ? 'maingear' : 'nosegear', x ? (x > 0 ? 'R' : 'L') : ''); const g = new THREE.Group(); g.position.set(x, y, z); body.add(g); const L = y + A320.axisUp - r, cyl = (a, b, r0, mat = matSteel) => { const A = V(...a), B = V(...b), c = put3(new THREE.CylinderGeometry(r0, r0, A.distanceTo(B), 14), mat, g); c.position.copy(A).lerp(B, .5); c.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); return c; }, k = x ? 1 : .72;
  cyl([0, .1, 0], [0, -L * .55, 0], .125 * k, matGrey); cyl([0, -L * .5, 0], [0, -L, 0], .085 * k, matMetal); cyl([-W, -L, 0], [W, -L, 0], .07 * k); cyl([0, -L * .5, .12 * k], [0, -L * .72, .34 * k], .03); cyl([0, -L * .72, .34 * k], [0, -L * .95, .1 * k], .03); if (x) cyl([0, -L * .45, 0], [-Math.sign(x) * 1.35, .05, 0], .055, matGrey); else cyl([0, -L * .45, 0], [0, .05, 1.0], .045, matGrey);
  for (const d of [-1, 1]) { const w = new THREE.Group(); w.position.set(d * W, -L, 0); g.add(w); const t = put3(new THREE.TorusGeometry(r * .73, r * .27, 14, 34), matTyre, w); t.rotation.y = Math.PI / 2; t.scale.z = x ? 1.25 : 1.1; const h = put3(new THREE.CylinderGeometry(r * .56, r * .56, r * .42, 24), matGrey, w); h.rotation.z = Math.PI / 2; for (let i = 0; i < 6; i++) { const b = put3(new THREE.CylinderGeometry(r * .07, r * .07, r * .45, 8), matDark, w), a = i / 6 * 6.283; b.rotation.z = Math.PI / 2; b.position.set(0, Math.cos(a) * r * .34, Math.sin(a) * r * .34); } wheels.push(w); }
  if (x) { const d = put3(new THREE.BoxGeometry(.05, L * .72, .95), matCoral, g); d.position.set(Math.sign(x) * .34, -L * .36, 0); d.rotation.z = Math.sign(x) * .06; } else for (const s of [-1, 1]) { const d = put3(new THREE.BoxGeometry(.03, .42, 1.7), matCoral); d.position.set(s * .42, -1.98, z + .5); d.rotation.z = s * -.12; legs.doors = [...(legs.doors || []), d]; }
  legs.push({ g, x, y });
}
// 움직이는 부품을 act 값대로 놓는다. gear 1 = 바퀴를 내림, flap 1 = 플랩을 끝까지 폄, sp 1 = 스포일러를 세움
// ail 1 = 오른쪽으로 기울임(오른쪽 에일러론이 올라감), elev 1 = 기수를 듦(승강키가 올라감), rud 1 = 기수를 오른쪽으로(방향키가 오른쪽으로)
const act = { gear: 1, flap: .5, sp: 0, ail: 0, elev: 0, rud: 0 };
function posePlane() {
  for (const l of legs) { const k = 1 - act.gear, e = k * k * (3 - 2 * k); l.g.visible = act.gear > .03; if (l.x) { l.g.rotation.z = -Math.sign(l.x) * e * 1.42; } else l.g.rotation.x = e * 1.6; } legs.doors.forEach(d => d.visible = act.gear > .03);
  for (const f of flaps) { const k = act.flap; f.g.position.set(f.p0.x, f.p0.y - .034 * f.ch * k, f.p0.z + .15 * f.ch * k * (f.ch < 5 ? 1.05 : .8)); f.g.quaternion.setFromAxisAngle(f.ax, f.m * k * .62); }
  for (const f of slats) { const k = Math.min(1, act.flap * 1.7); f.g.position.set(f.p0.x, f.p0.y - .16 * k, f.p0.z - .2 * k); f.g.quaternion.setFromAxisAngle(f.ax, -f.m * k * .3); }
  for (const s of spoil) s.g.quaternion.setFromAxisAngle(s.ax, -s.m * act.sp * .84);
  for (const f of ails) f.g.quaternion.setFromAxisAngle(f.ax, -act.ail * .4); for (const f of elevs) f.g.quaternion.setFromAxisAngle(f.ax, -f.m * act.elev * .4); rud.g.quaternion.setFromAxisAngle(rud.ax, act.rud * .45);
}
