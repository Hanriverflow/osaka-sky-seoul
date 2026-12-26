// ---------------------------------------------------------------------
//  몸통 속 장면: 왼쪽 겉면을 기수에서 꼬리 쪽으로 차례로 열어 속을 들여다본다. 단추를 누르면 그곳으로 다가간다
//  겉면은 모델 그대로 두고, 구멍 그림(hole)에 칠해진 자리만 그리지 않는다. 속은 이 장에서만 나오는 덧그림이다
//  문턱·창·문의 자리와 몸통의 굵기는 모델의 치수(A320, fusAt)를 따른다. 의자와 짐, 조종실의 기계는 거기에 맞춰 그려 넣은 약도다
// ---------------------------------------------------------------------
SCENES.inside = (() => {
  const FLOOR = -.49, HOLD = -1.64, SKIN = .09, HALF = LEN / 2, I = asDeco(new THREE.Group()); I.visible = false; decoP.add(I);   // 객실 바닥과 짐칸 바닥의 높이, 벽의 두께
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, side: THREE.DoubleSide, ...o }), add = (g, mat, par = I) => { const m = asDeco(new THREE.Mesh(g, mat)); par.add(m); return m; };
  const wall = std('#e9e4d8'), edgeM = std('#e6dccb', { emissive: '#e6dccb', emissiveIntensity: .12 }), grey = std('#8a919d'), navy = std('#2a3a64'), coral = std('#e2583c'), dark = std('#2b303b'), steel = std('#a9afb8', { roughness: .32, metalness: .8 });

  // ── 구멍: 옆에서 본 모양 [st, 높이]. 모서리를 r 만큼 둥글리고, 굽은 겉면을 잘 따라가게 긴 변을 잘게 나눈다
  const rounded = (P, r) => { const out = [], n = P.length, to = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; };
    P.forEach((c, i) => { const a = to(c, P[(i + n - 1) % n], r), b = to(c, P[(i + 1) % n], r); for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; out.push([0, 1].map(q => u * u * a[q] + 2 * u * t * c[q] + t * t * b[q])); } });
    return out.flatMap((a, i) => { const b = out[(i + 1) % out.length], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .3)); return Array.from({ length: m }, (_, k) => [lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]); }); };
  const rect = (a, b, y0, y1) => [[a, y0], [b, y0], [b, y1], [a, y1]], CABIN = [[6.05, 13.2], [13.5, 20.8], [21.1, 28.3]];
  const HOLES = [rounded([[1.95, FLOOR], [4.3, FLOOR], [4.3, 1.4], [2.58, 1.02], [2.58, .16], [1.95, .16]], .14), ...CABIN.map(([a, b]) => rounded(rect(a, b, FLOOR, 1.5), .22)), rounded(rect(7.1, 10.9, HOLD, -.72), .16), rounded(rect(35.75, 36.85, .72, 1.42), .16)];
  const hole = (() => { const W = HQ ? 4096 : 2048, H = W / 8, c = canv(W, H), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; for (const P of HOLES) { g.beginPath(); for (const [st, y] of P) g.lineTo(st / LEN * W, (y + 2.2) / 4.4 * H); g.fill(); } const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })();
  // 왼쪽 날개의 기름통 자리: 몸통 중심에서 잰 거리와, 시위의 비율
  const TANK = { x: [3.3, 11.8], c: [.2, .57] }, open = { value: 0 };   // open: 기수에서 이만큼(m)까지 열렸다
  // 겉면의 재질을 따로 떠서, 구멍에 든 점을 버리게 한다. 재질을 뜨면 판금의 울렁임(onBeforeCompile)이 빠지므로 다시 넣는다 (12_engine 과 같은 까닭)
  const pierce = (mesh, test, key, flip = '1.') => { const src = mesh.material, m = src.clone(); m.onBeforeCompile = (s, r) => { src.onBeforeCompile(s, r); s.uniforms.uHole = { value: hole }; s.uniforms.uOpen = open;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vTop;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt=position; vTop=normal.y*${flip};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHole; uniform float uOpen; varying vec3 vAt; varying float vTop;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n{ float st=vAt.z+${HALF.toFixed(3)}; if(st<uOpen && vAt.x<0. && ${test}) discard; }`); };
    m.customProgramCacheKey = () => key + flip; mesh.material = m; };
  // 배 덮개와 조종실 창도 겉면에 겹쳐 있으므로 함께 뚫는다. 날개는 윗면만 연다 (flip: 이 조각에서 윗면이 보는 쪽)
  body.traverse(o => { if (!o.isMesh) return; const { part, unit } = o.userData;
    if (part === 'fuselage' || part === 'belly' || part === 'cockpit') pierce(o, `texture2D(uHole,vec2(st/${LEN.toFixed(3)},(vAt.y+2.2)/4.4)).r>.5`, 'inside-' + part + o.material.type + o.material.clearcoat);
    else if (part === 'wing' && unit === 'L') { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b.max.x - b.min.x > 10) pierce(o, `vTop>0. && -vAt.x>${TANK.x[0].toFixed(2)} && -vAt.x<${TANK.x[1].toFixed(2)} && vMapUv.x>${TANK.c[0]} && vMapUv.x<${TANK.c[1]}`, 'inside-wing', o.geometry.attributes.normal.getY(ringCut.length + 6) > 0 ? '1.' : '-1.'); } });

  // ── 벽과 바닥. on: 몸통 왼쪽 겉면에서 d 만큼 안으로 들어간 점 / halfAt: 그 높이에서 안쪽 벽까지의 반폭
  const angAt = (st, y, d = 0) => { const [, yc, h] = fusAt(st); return Math.acos(clamp((y - yc) / (h - d), -1, 1)); }, on = (st, y, d) => { const [w, yc, h] = fusAt(st), a = angAt(st, y); return [-(w - d) * Math.sin(a), yc + (h - d) * Math.cos(a), ST(st)]; }, halfAt = (st, y, d = SKIN) => (fusAt(st)[0] - d) * Math.sin(angAt(st, y, d));
  const grid = (rows, cols, f, mat, uvf) => { const p = [], uv = [], ix = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const q = f(i / rows, j / cols); p.push(...q); uv.push(...(uvf ? uvf(q) : [i / rows, j / cols])); if (i && j) { const n = i * (cols + 1) + j; ix.push(n, n - 1, n - cols - 2, n, n - cols - 2, n - cols - 1); } } return add(geoOf(p, uv, ix), mat); };
  for (const P of HOLES) { const thick = P === HOLES[5] ? .04 : SKIN, Q = [...P, P[0]], p = [], uv = [], ix = []; Q.forEach(([st, y], i) => { p.push(...on(st, y, .004), ...on(st, y, thick + .01)); uv.push(0, 0, 0, 0); if (i) { const n = i * 2; ix.push(n - 2, n - 1, n, n - 1, n + 1, n); } }); add(geoOf(p, uv, ix), edgeM); }
  // 안쪽 벽: 안을 보는 면만 그린다. 그래서 보는 쪽(왼쪽)의 벽은 저절로 빠진다. 객실 벽에는 창을 그리고, 바닥 아래는 짐칸의 색으로 칠한다
  const L0 = 1.55, L1 = 28.6, shell = (a, b, d, mat, uvf) => { const m = grid(Math.ceil((b - a) * 1.6) + 6, 48, (i, j) => { const st = lerp(a, b, i), [w, y, h] = fusAt(st), g = j * 2 * Math.PI; return [(w - d) * Math.sin(g), y + (h - d) * Math.cos(g), ST(st)]; }, mat, uvf), g = m.geometry, k = 5 * 49 + 12; if (g.attributes.normal.getX(k) * g.attributes.position.getX(k) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } return m; };
  const lining = (() => { const W = 4096, H = 512, c = canv(W, H), g = c.getContext('2d'), X = st => (st - L0) / (L1 - L0) * W, Y = y => (y + 2.1) / 4.2 * H, kx = W / (L1 - L0), ky = H / 4.2; g.fillStyle = '#efe9dd'; g.fillRect(0, 0, W, H); g.fillStyle = '#b8b1a3'; g.fillRect(0, 0, W, Y(FLOOR)); g.fillStyle = '#d9d2c3'; g.fillRect(X(4.4), Y(FLOOR), W, .55 * ky);
    g.strokeStyle = 'rgba(60,64,80,.28)'; g.lineWidth = 2; for (let st = 6; st < L1; st += A320.winPitch * 2) { g.beginPath(); g.moveTo(X(st), 0); g.lineTo(X(st), Y(FLOOR)); g.stroke(); } g.strokeStyle = 'rgba(60,64,80,.13)'; for (let st = 6; st < L1; st += A320.winPitch * 3) { g.beginPath(); g.moveTo(X(st), Y(FLOOR)); g.lineTo(X(st), H); g.stroke(); }
    const E = A320.exits, y = A320.winY; for (const m of [...Array.from({ length: 15 }, (_, k) => E[0].st - A320.winPitch * (15 - k)), ...E.map(d => d.st), ...Array.from({ length: 25 }, (_, k) => E[1].st + A320.winPitch * (k + 1))]) for (const [w, h, col] of [[.36, .5, '#cfc7b6'], [.25, .38, '#a9d4f2']]) { g.fillStyle = col; g.beginPath(); g.roundRect(X(m) - w / 2 * kx, Y(y - h / 2), w * kx, h * ky, w * .42 * kx); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  shell(L0, L1, SKIN, new THREE.MeshStandardMaterial({ map: lining, emissive: '#fff', emissiveMap: lining, emissiveIntensity: .3, roughness: .8, side: THREE.BackSide }), ([, y, z]) => [(z + HALF - L0) / (L1 - L0), (y + 2.1) / 4.2]);
  shell(35.4, 37, .04, std('#4b505c', { side: THREE.BackSide }));
  const plate = (a, b, y, mat, half) => grid(24, 1, (i, j) => { const st = lerp(a, b, i), h = Math.min(half || 9, halfAt(st, y)); return [lerp(-h, h, j), y, ST(st)]; }, mat);
  plate(1.6, 4.42, FLOOR, std('#6f7683')); plate(5.9, L1, FLOOR, std('#7d8494')); plate(5.9, L1, FLOOR + .01, std('#56648c'), .22); plate(6.9, 11.1, HOLD, std('#99917f'));
  const board = (st, y0, y1, mat) => { const [w, yc, h] = fusAt(st), a = angAt(st, y1, SKIN), b = angAt(st, y0, SKIN), P = Array.from({ length: 21 }, (_, i) => { const g = lerp(a, b, i / 20); return [(w - SKIN) * Math.sin(g), yc + (h - SKIN) * Math.cos(g)]; }); grid(20, 1, (i, j) => { const [x, y] = P[Math.round(i * 20)]; return [j ? x : -x, y, ST(st)]; }, mat); };   // 몸통을 가로막는 벽
  board(1.62, FLOOR, 1, grey); board(4.42, FLOOR, 2, wall); board(5.95, FLOOR, 2, wall); board(28.45, FLOOR, 2, wall); board(7, HOLD, FLOOR, wall); board(11, HOLD, FLOOR, wall);
  const box = (w, h, d, x, y, st, mat, rx = 0) => { const m = add(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, ST(st)); m.rotation.x = rx; return m; };
  for (const st of [4.4, 28.43]) box(.62, 1.75, .02, 0, FLOOR + .88, st, std('#c4bcab'));   // 벽의 문

  // ── 의자와 짐. 같은 모양이 많으니 한 번에 그린다. puts: 놓을 자리마다 [x, 높이, st, 크기, 색]
  const many = (g, mat, puts) => { const m = asDeco(new THREE.InstancedMesh(g, mat, puts.length)), t = new THREE.Object3D(); puts.forEach(([x, y, st, s = 1, col, turn = 0], i) => { t.position.set(x, y, ST(st)); t.rotation.y = turn; Array.isArray(s) ? t.scale.set(...s) : t.scale.setScalar(s); t.updateMatrix(); m.setMatrixAt(i, t.matrix); if (col) m.setColorAt(i, C(col)); }); I.add(m); return m; };
  const soft = (P, w, r = .025) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(q => V2(...q))), { depth: w - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2 }); g.translate(0, 0, -w / 2 + r); g.rotateY(-Math.PI / 2); return g; };   // 옆모습 [뒤로, 위로] 을 폭 w 로 늘인다
  const seatG = soft([[-.22, .32], [-.24, .42], [.13, .41], [.25, 1.1], [.32, 1.1], [.24, .34]], .43), headG = soft([[.17, .88], [.2, 1.1], [.24, 1.13], [.22, .88]], .34, .02), armG = soft([[-.16, .6], [-.16, .63], [.18, .63], [.18, .6]], .05, .012), legG = new THREE.BoxGeometry(.05, .3, .36);
  const ROWS = 30, SEAT = [.5, .96, 1.42], rows = Array.from({ length: ROWS }, (_, i) => 6.8 + i * .72), each = L => rows.flatMap(st => [1, -1].flatMap(s => L.map(x => [s * x, FLOOR, st])));
  many(seatG, navy, each(SEAT)); many(headG, coral, each(SEAT)); many(armG, grey, each([.27, .73, 1.19, 1.65])); many(legG, dark, each([.62, 1.3]).map(([x, y, st]) => [x, y + .16, st]));
  // 승객: 의자마다 한 사람씩. '의자' 이름표가 가리키는 자리(EMPTY 번째 줄의 왼쪽 셋)는 의자가 보이게 비워 둔다
  const EMPTY = 8; let aboard = 0;
  { const r = rng(77), all = PASSENGERS.reduce((n, o) => n + o.share, 0), puts = PASSENGERS.map(() => []); rows.forEach((st, i) => { for (const s of [1, -1]) for (const x of SEAT) { if (i === EMPTY && s < 0) continue; let q = r() * all, k = 0; while ((q -= PASSENGERS[k].share) > 0) k++; puts[k].push([s * x, FLOOR, st + .03, 1, null, (r() - .5) * .11]); aboard++; } }); PASSENGERS.forEach((o, k) => many(PEOPLE.person(o), PEOPLE.mat, puts[k])); }
  // 머리 위 선반: 먼 쪽(오른쪽)만 그린다. 가까운 쪽은 겉면과 함께 열려 있다
  { const m = add(new THREE.ExtrudeGeometry(new THREE.Shape([[.98, 1.24], [1.04, 1.1], [1.52, 1.12], [1.18, 1.58], [1, 1.52]].map(q => V2(...q))), { depth: 22, bevelEnabled: false }), std('#f6f2e9', { emissive: '#fff', emissiveIntensity: .1 })); m.position.z = ST(6.2); }
  many(new THREE.BoxGeometry(.05, .3, .018), std('#9aa0ac'), Array.from({ length: 21 }, (_, i) => [.99, 1.38, 7.2 + i]));
  { const r = rng(5), cols = ['#e2583c', '#31426f', '#d9a441', '#6f8fc0', '#7b6a58', '#5d8a72', '#b8586f'], cases = []; for (let st = 7.35, k = 0; st < 10.8; st += .4) for (const [x, y, h] of [[-.68, HOLD, .46], [-1.02, HOLD + .5, .36], [-.05, HOLD, .5], [-.35, HOLD + .52, .34], [.6, HOLD, .48], [.35, HOLD + .52, .36]]) { const hh = h * (.82 + r() * .18); if (r() > .06) cases.push([x + (r() - .5) * .06, y + hh / 2 + .02, st, [.56, hh, .33], cols[k++ * 3 % 7], (r() - .5) * .16]); }
    const g = soft([[-.44, -.44], [-.44, .44], [.44, .44], [.44, -.44]], 1, .06); many(g, std('#fff', { roughness: .55 }), cases); many(new THREE.BoxGeometry(1, 1, 1), dark, cases.map(([x, y, st, [w, h, d], , t]) => [x - .12, y, st, [.05, h * 1.02, d * 1.02], null, t])); }

  // ── 조종실: 두 자리, 화면 여섯이 달린 앞판, 가운데 받침, 바깥쪽 옆의 조종간
  many(seatG, std('#7d7468'), [[-.56, FLOOR, 3.2, 1.12], [.56, FLOOR, 3.2, 1.12]]); many(headG, std('#c9bfae'), [[-.56, FLOOR, 3.2, 1.12], [.56, FLOOR, 3.2, 1.12]]); many(armG, dark, [-.86, -.26, .26, .86].map(x => [x, FLOOR, 3.2, 1.12]));
  // 기장은 왼손을, 부기장은 오른손을 바깥쪽 조종간에 얹는다. 손의 자리는 저마다의 발밑에서 잰 거리다
  for (const [who, s] of [['captain', -1], ['mate', 1]]) { const lap = [-s * .1, .62, -.3], stick = [s * .49, .585, -.41], m = add(PEOPLE.person({ ...PEOPLE.CAST[who], seat: .475, lean: .13, hands: s < 0 ? [stick, lap] : [lap, stick] }), PEOPLE.mat); m.position.set(s * .56, FLOOR, ST(3.27)); }
  const desk = std('#59616f'); box(2, .44, .12, 0, .02, 2.14, desk, -.2); box(2.02, .06, .42, 0, .27, 2.22, dark); box(.4, .5, .95, 0, FLOOR + .25, 2.72, desk); for (const x of [-1, 1]) { box(.2, .34, .7, x * 1.05, FLOOR + .2, 3, desk); box(.045, .2, .045, x * 1.05, FLOOR + .46, 2.84, dark, -.15); } for (const x of [-.07, .07]) box(.05, .16, .05, x, FLOOR + .57, 2.78, coral, .3);
  { const c = canv(768, 128), g = c.getContext('2d'); for (let i = 0; i < 6; i++) { g.save(); g.translate(i * 128, 0); g.beginPath(); g.rect(4, 4, 120, 120); g.clip(); if (i === 0 || i === 5) { g.fillStyle = '#5ab4ec'; g.fillRect(0, 0, 128, 66); g.fillStyle = '#b9763c'; g.fillRect(0, 66, 128, 62); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(30, 66); g.lineTo(98, 66); g.stroke(); } else { g.fillStyle = '#12213d'; g.fillRect(0, 0, 128, 128); g.lineWidth = 5; g.strokeStyle = ['#7fe3b0', '#8fd0ff', '#ffd28a', '#7fe3b0'][i - 1]; g.beginPath(); if (i === 1 || i === 4) { g.arc(64, 104, 70, Math.PI * 1.15, Math.PI * 1.85); g.moveTo(64, 104); g.lineTo(76, 28); } else for (const x of [38, 90]) { g.moveTo(x + 22, 60); g.arc(x, 60, 22, 0, 4.4); } g.stroke(); } g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = add(new THREE.PlaneGeometry(1.86, .31), new THREE.MeshBasicMaterial({ map: t })); m.position.set(0, .03, ST(2.14) + .066); m.rotation.x = -.2; }

  // ── 왼쪽 날개 속의 기름통: 앞뒤의 긴 뼈대(날개보)와 촘촘한 갈비뼈 사이에 기름이 차 있다
  const inWing = (x, c, f) => { const s = wingAt(x); return [-x, s[1] + lerp(lo(c), up(c), f) * s[4] * s[3], s[2] + c * s[3]]; }, [X0, X1] = TANK.x, [C0, C1] = TANK.c, rib = std('#cdbf9f', { emissive: '#cdbf9f', emissiveIntensity: .12 });
  for (const c of [C0, C1]) grid(20, 1, (i, j) => inWing(lerp(X0, X1, i), c, lerp(.05, .995, j)), rib); for (let i = 0; i <= 11; i++) grid(8, 1, (k, j) => inWing(lerp(X0, X1, i / 11), lerp(C0, C1, k), lerp(.05, i % 11 ? .9 : .995, j)), rib);
  grid(24, 8, (i, j) => inWing(lerp(X0, X1, i), lerp(C0, C1, j), .62), new THREE.MeshPhysicalMaterial({ color: '#f0aa38', emissive: '#e08a1c', emissiveIntensity: .25, roughness: .12, clearcoat: 1, side: THREE.DoubleSide }));

  // ── 꼬리 속의 작은 엔진(보조 동력 장치): 통, 띠, 앞에 붙은 발전기, 꼬리 끝으로 나가는 배기관
  { const G = new THREE.Group(); G.position.set(-.06, 1.06, ST(35.86)); I.add(G); const lat = (P, mat) => { const m = add(new THREE.LatheGeometry(P.map(q => V2(...q)), 28), mat, G); m.rotation.x = Math.PI / 2; }; lat([[.01, 0], [.2, 0], [.2, .2], [.29, .24], [.3, .5], [.22, .58], [.19, .78], [.12, .84], [.12, 1.3]], steel); lat([[.305, .27], [.315, .27], [.315, .34], [.305, .34]], coral); lat([[.2, .68], [.215, .68], [.215, .72], [.2, .72]], std('#d9a441'));
    for (const [y, r] of [[-.13, .06], [.15, .045]]) { const m = add(new THREE.CylinderGeometry(r, r, .42, 12), y > 0 ? coral : dark, G); m.rotation.x = Math.PI / 2; m.position.set(-.26, y, .34); } const t = add(new THREE.TorusGeometry(.17, .022, 8, 24, 3.6), std('#d9a441'), G); t.position.set(-.2, 0, .42); t.rotation.y = Math.PI / 2; }

  // ── 구멍의 테두리: 잉크로 한 번 긋는다
  const TE = rounded([[X0, C0], [X1, C0], [X1, C1], [X0, C1]], .02), rims = inkLines(HOLES.reduce((n, P) => n + P.length, 0) + TE.length, INK, 1.4, null, decoP);
  { let n = 0; for (const P of HOLES) n = inkPath(rims, n, P.map(([st, y]) => V(...on(st, y, -.012))), true); n = inkPath(rims, n, TE.map(([x, c]) => { const q = inWing(x, c, 1); return V(q[0], q[1] + .012, q[2]); }), true); rims.done(n); }

  // ── 종이에 그린 단면: 몸통을 가로로 자른 모습. 늘 보는 쪽을 향한다
  const cutG = new THREE.Group(), thickL = inkLines(420, INK, 1.4, null, cutG), thinL = inkLines(160, '#7d89ab', 1, null, cutG); deco.add(cutG);
  { let n = 0, k = 0; const ring = d => Array.from({ length: 72 }, (_, i) => { const a = i / 72 * 2 * Math.PI, [w, , h] = fusAt(12); return V((w - d) * Math.sin(a), (h - d) * Math.cos(a)); }), path = (P, close) => { n = inkPath(thickL, n, P.map(q => q.isVector3 ? q : V(...q)), close); }, thin = (...P) => { k = inkPath(thinL, k, P.map(q => V(...q))); };
    path(ring(0), true); path(ring(SKIN), true); const hf = halfAt(12, FLOOR), hh = halfAt(12, HOLD); path([[-hf, FLOOR], [hf, FLOOR]]); path([[-hf, FLOOR - .1], [hf, FLOOR - .1]]); path([[-hh, HOLD], [hh, HOLD]]);
    for (const s of [1, -1]) { path([[.98, 1.24], [1.04, 1.1], [1.52, 1.12], [1.18, 1.58], [1, 1.52]].map(([x, y]) => [s * x, y]), true); for (const y of [.5, .94]) thin([s * halfAt(12, y), y], [s * halfAt(12, y, 0), y]); for (const x of SEAT) { path(rounded([[x - .19, .42], [x + .19, .42], [x + .17, 1.12], [x - .17, 1.12]], .07).map(([a, b]) => [s * a, FLOOR + b]), true); path([[x - .21, .42], [x + .21, .42], [x + .21, .3], [x - .21, .3]].map(([a, b]) => [s * a, FLOOR + b]), true); thin([s * (x - .15), FLOOR + .92], [s * (x + .15), FLOOR + .92]); thin([s * (x - .12), FLOOR + .3], [s * (x - .12), FLOOR]); thin([s * (x + .12), FLOOR + .3], [s * (x + .12), FLOOR]); } }
    for (const [x, y, w, h] of [[-.72, 0, .52, .62], [-.12, 0, .5, .34], [-.12, .36, .4, .3], [.5, 0, .4, .7]]) { path(rounded(rect(x - w / 2, x + w / 2, HOLD + y + .02, HOLD + y + h), .05), true); thin([x, HOLD + y + .02], [x, HOLD + y + h]); }
    for (let y = -2.6; y < 2.6; y += .5) thin([0, y], [0, y + (Math.round(y * 2) % 2 ? .12 : .34)]); thickL.done(n); thinL.done(k); thickL.m.depthTest = thinL.m.depthTest = false; }

  // ── 볼 곳. shot·phone·side 는 CH 의 것과 같은 꼴이다
  const AIR = isa(cruise().h).p / isa(0).p, thin = Math.floor(1 / AIR);   // 날아갈 때 바깥 공기의 압력은 땅의 thin 분의 1 이 안 된다
  const SPOTS = [
    { shot: { az: -104, el: 7, d: 12, x: -.6, up: .25, z: ST(3) }, phone: { d: 9.5, z: ST(3.3), box: [.3, .3] }, say: tell('조종사 두 분이 나란히 앉아. 앞에 있는 화면을 보면 높이와 빠르기, 가는 길을 다 알 수 있어.', '왼쪽 자리가 기장, 오른쪽 자리가 부기장입니다. 앞 계기판에 자세, 고도, 속도, 항로가 나오고 바깥쪽 손으로 사이드스틱을 잡습니다.') },
    { shot: { az: -114, el: 6, d: 17, x: -.4, up: .35, z: ST(13.2) }, phone: { d: 12.5, z: ST(12.4), box: [.3, .3] }, say: tell(`한 줄에 여섯 명씩 서른 줄, ${ROWS * 6}명이 타! 높은 하늘은 공기가 땅의 ${thin}분의 1도 안 돼서, 안에 꼭꼭 채워 둬.`, `6석 ${ROWS}열, ${ROWS * 6}석 배치입니다. 순항 고도의 기압은 지상의 ${Math.round(AIR * 100)}% 정도라 객실을 여압합니다.`) },
    { shot: { az: -108, el: 6, d: 14, x: -1, up: -.6, z: ST(9) }, phone: { d: 9.6, box: [.28, .28] }, say: tell('우리 발밑은 짐칸이야. 여행 가방도 여기 차곡차곡 누워서 같이 날아왔어.', '객실 바닥 아래는 화물칸입니다. 위탁 수하물과 화물을 무게 균형에 맞춰 앞뒤로 나눠 싣습니다.') },
    { shot: { az: -128, el: 38, d: 27, x: -7, up: -.8, z: ST(15.8) }, phone: { d: 19, box: [.3, .3] }, say: tell('날개 속은 커다란 기름통! 배 속의 통까지 다 채우면 욕조 100개가 넘는 기름이 들어가.', '날개 구조 자체가 연료 탱크입니다. 중앙 탱크까지 약 2만 3,700리터가 들어갑니다. 날개 속 연료의 무게는 비행 중 날개가 위로 휘는 힘을 덜어 줍니다.') },
    { shot: { az: -104, el: 11, d: 12, x: -.4, up: 1.05, z: ST(36) }, phone: { d: 8, box: [.28, .28] }, say: tell('꼬리 끝에 작은 엔진이 하나 더 있어! 땅에 서 있을 때 전기와 시원한 바람을 만들어 줘.', '보조 동력 장치(APU)입니다. 주 엔진이 꺼져 있을 때 전기와 압축 공기를 공급하고, 엔진 시동을 돕습니다. 비행 중에는 예비 전원이 됩니다.') },
  ];
  // 이름표: 가리키는 자리와 핀이 뻗는 쪽(m). s = 언제 나오는지 (−1 은 통째로 볼 때, 나머지는 그곳에 다가갔을 때). go 가 있으면 화면에서 눌러도 그곳으로 간다
  const tag = (s, text, at, d, go, phone = true) => ({ s, n: note(text), at: V(...at), d: V(...d), go, phone, w: 0, p: V(), q: V() }), wingP = inWing(8, .4, .7);
  const TAGS = [
    tag(-1, '조종실', on(3.95, .9, 0), [0, 3.4, -2.4], 0), tag(-1, '객실', on(15.6, 1.2, 0), [0, 3.6, 0], 1), tag(-1, tell('짐칸', '화물칸'), on(9, -1.2, 0), [-2, -3.4, 0], 2), tag(-1, tell('기름통', '연료 탱크'), wingP, [-1.2, -3.4, 1], 3), tag(-1, tell('꼬리 엔진', 'APU'), on(36.3, 1.05, 0), [-1, -2.8, 2], 4),
    tag(0, '기장', [-.78, .42, ST(3.3)], [0, .25, 1.5]), tag(0, '부기장', [.5, .7, ST(3.24)], [0, 1.15, -.5]), tag(0, tell('조종간', '사이드스틱'), [-1.05, .02, ST(2.84)], [-.2, -1.3, .5]),
    tag(1, '머리 위 선반', [1.04, 1.12, ST(12.2)], [0, 1.7, 0]), tag(1, tell('의자', '좌석'), [-1.42, -.03, ST(12.55)], [-1, -1.9, -1]), tag(1, '창', [1.86, .72, ST(A320.exits[1].st + A320.winPitch * 2)], [0, 2, 0], undefined, false),
    tag(2, tell('여행 가방', '수하물'), [-1.2, -.95, ST(9.8)], [0, -1.5, 1]), tag(2, '객실', on(9.7, 1.1, 0), [0, 1.4, 0]),
    tag(3, tell('기름', '연료'), inWing(6.2, .42, .62), [0, 2.6, 0]), tag(3, tell('갈비뼈', '리브'), inWing(X0 + (X1 - X0) * 8 / 11, .5, .9), [0, 2.2, 1]),
    tag(4, tell('작은 엔진', 'APU'), [-.34, 1.12, ST(36.2)], [0, 1.1, -.4]), tag(4, tell('뜨거운 바람이 나가는 곳', 'APU 배기구'), [0, 1.225, ST(LEN)], [0, -1, .2]),
  ];
  const pins = inkLines(TAGS.length, INK, 1.2), dots = inkDots(TAGS.length, 6), say = sayer('inside-say'), btns = [-1, 0, 1, 2, 3, 4].map(i => $(`inside-${i + 1}`)); pins.m.depthTest = dots.m.depthTest = false; TAGS.forEach((_, i) => dots.col.set([.133, .188, .353], i * 3));
  const veil = $('veil'); let cur = -1, cw = 0; const v1 = V(), mark = i => { cur = i; btns.forEach((b, k) => b.setAttribute('aria-pressed', k === i + 1)); }, pick = i => { mark(i); lookFrom(shotOf(CH[chNow])); }; btns.forEach((b, k) => b.addEventListener('click', () => pick(k - 1)));
  return {
    shot: () => SPOTS[cur], enter() { mark(-1); }, leave() { mark(-1); },
    // 화면을 눌렀을 때: 통째로 볼 때는 이름표나 그것이 가리키는 자리를 누르면 그곳으로 간다. 다가가 있을 때 누르면 다시 통째로 본다
    tap(x, y) { if (cur >= 0) return pick(-1); let best = 46, to = -1; for (const t of TAGS) if (t.s < 0 && t.w > .5) for (const p of [t.p, t.q]) { v1.copy(p).project(camera); const d = Math.hypot((v1.x * .5 + .5) * canvas.clientWidth - x, (.5 - v1.y * .5) * canvas.clientHeight - y); if (d < best) { best = d; to = t.go; } } if (to >= 0) pick(to); },
    drive(want) { want.bob = cur < 0 ? 1 : .25; want.fan = .6; },
    draw(w, dt) {
      const k = smooth(.55, 1, w), e = CALM ? 1 : 1 - Math.exp(-dt * 7), nar = NARROW(), ease = (a, b) => Math.abs(b - a) < .004 ? b : a + (b - a) * e; I.visible = w > 0; open.value = w > 0 ? (LEN + 1) * smooth(.12, .97, w) : 0; rims.show(k);
      say(cur, cur < 0 ? tell('왼쪽 옆을 활짝 열었어! 어디부터 들여다볼까?', '왼쪽 외판을 걷어 낸 단면입니다. 보고 싶은 곳을 고르세요.') : SPOTS[cur].say);
      veil.classList.toggle('on', w > .5 && cur >= 0); veil.style.height = nar ? `${Math.round(seat.T + 44)}px` : ''; cw = ease(cw, cur < 0 && !nar && !SIDEWAYS() ? 1 : 0); cutG.quaternion.copy(camera.quaternion); cutG.position.set(9.6, -10.6, -shot.d * wide()).applyMatrix4(camera.matrixWorld); cutG.scale.setScalar(1.55); thickL.show(k * cw); thinL.show(k * cw);
      let n = 0; for (const t of TAGS) { t.w = ease(t.w, t.s === cur && (t.phone || !nar) ? 1 : 0); const a = k * t.w; decoP.localToWorld(t.p.copy(t.at)); t.q.copy(t.p).addScaledVector(t.d, nar && t.s < 0 ? .8 : 1); t.n.at(t.q, a); if (a > .02) { pins.seg(n, t.p.x, t.p.y, t.p.z, t.q.x, t.q.y, t.q.z); t.p.toArray(dots.pos, n++ * 3); } } pins.done(n); pins.show(k); dots.done(n); dots.show(k);
      if (!w) { cw = 0; for (const t of TAGS) t.w = 0; }
    },
    // spot: 지금 보는 곳 (−1 = 통째로) / open: 기수에서 열린 데까지(m) / seats: 의자의 수 / aboard: 앉아 있는 승객의 수 / out: 바깥 공기의 압력 ÷ 땅의 압력
    get state() { return { spot: cur, open: open.value, shown: I.visible, seats: ROWS * 6, aboard, out: AIR }; },
  };
})();
