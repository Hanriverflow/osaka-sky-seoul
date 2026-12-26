// ---------------------------------------------------------------------
//  엔진 장면: 왼쪽 엔진을 세로로 반 갈라 속을 들여다본다. 레버를 밀면 팬이 빨리 돌고, 공기 알갱이가 빨리 흐르고, 미는 힘이 커진다
//  엔진은 공기를 뒤로 던지고 그 반작용으로 앞으로 간다. 들어온 공기 12 가운데 11 은 팬만 지나 바깥 길로 나가고(찬 바람), 1 만 가운데로 들어가 눌리고 타서 터빈을 돌린다. 터빈은 긴 막대로 팬을 돌린다
//  겉모양(NAC)과 숫자(ENGINE, engineAt)는 모델과 07_aero 의 것이다. 속(가운데 통로의 굵기, 압축기·연소실·터빈의 자리)은 겉모양에 맞춰 그려 넣은 약도이고 실제 치수가 아니다
//  가운데 통로는 알아볼 수 있게 실제보다 굵게 그렸다. 공기가 갈리는 비율은 통로의 굵기가 아니라 알갱이의 수(11 : 1)가 말해 준다
// ---------------------------------------------------------------------
SCENES.engine = (() => {
  // 왼쪽 엔진의 묶음 (좌표: 입술 한가운데가 원점, +z 가 뒤, +y 가 위, 단위 m). 분해(08)가 조각마다 묶음을 하나씩 끼워 넣었으므로, 팬에서 몸통 바로 아래까지 거슬러 올라가 찾는다
  const upTo = o => { while (o.parent !== body) o = o.parent; return o; }, fan = fans.find(f => upTo(f).position.x < 0), eng = upTo(fan);
  const input = $('engine-lever'), oT = $('engine-thrust'), oR = $('engine-rps'), oA = $('engine-air'), bar = $('engine-bar'), say = sayer('engine-say');
  // 자르는 면: 엔진의 축을 지나는 세로 면. 바깥쪽(보는 쪽) 절반을 지운다. 왼쪽 엔진에만 걸리도록 그 조각들의 재질을 따로 떠서 입힌다. 팬은 통째로 남아 돈다
  // 재질을 뜨면 자르는 면은 딸려 온 복사본이 되고 판금의 울렁임(onBeforeCompile)은 빠지므로, 둘 다 다시 넣는다. 쓰지 않을 때는 면을 아주 멀리 둔다 (12_wing 과 같은 까닭)
  const cut = new THREE.Plane(V(1, 0, 0), 1e4), FAR = 1.45; renderer.localClippingEnabled = true;
  { const made = new Map(); eng.traverse(o => { if (!o.isMesh || o.userData.part === 'fan') return; const src = o.material; let m = made.get(src); if (!m) { m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; m.clippingPlanes = [cut]; made.set(src, m); } o.material = m; }); }
  const G = new THREE.Group(); G.position.copy(eng.position); decoP.add(G);   // 덧그림을 놓는 자리. 엔진과 같은 좌표를 쓴다
  // 엔진 걸이는 얇은 판이라, 잘린 가장자리가 보는 쪽으로 거의 누워 있다. 그런 면은 자른 자리의 점 하나 안에서 깊이가 크게 달라져 단면 그림 위로 점점이 비어져 나온다
  // 그래서 단면 그림이 나와 있는 동안에는 걸이를 숨기고, 그 옆모습을 자른 면에 납작하게 그려 넣는다 (모양은 모델에서 읽는다)
  let pylon; eng.traverse(o => { if (o.isMesh && o.userData.part === 'pylon') pylon = o; });
  const PYLON = pylon.geometry.parameters.shapes.getPoints().map(p => [p.x, p.y]).filter((p, i, a) => i === 0 || p[0] !== a[0][0] || p[1] !== a[0][1]);

  // ── 단면의 생김새. 모두 [z, 반지름] 이고 위쪽 절반만 적는다 (아래쪽은 뒤집어 그린다)
  const zr = a => a.map(([r, z]) => [z, r]), LIP = zr(NAC.lip), COWL = zr(NAC.cowl), LINER = zr(NAC.liner), TUBE = zr(NAC.core), PLUG = zr(NAC.plug);
  const rAt = (P, z, q = 1) => { let i = 1; while (i < P.length - 1 && z > P[i][0]) i++; const a = P[i - 1], b = P[i]; return lerp(a[q], b[q], clamp((z - a[0]) / (b[0] - a[0]))); };   // 꺾은선 P 의 z 에서의 값
  const NOSE = fan.children.find(o => o.geometry.type === 'LatheGeometry').geometry.parameters.points.map(p => [fan.position.z + p.y, p.x]).reverse();   // 팬 한가운데의 뾰족한 덮개 (모델에서 읽는다). 앞 끝부터
  const HUBZ = NOSE[NOSE.length - 1][0], EXIT = COWL[7][0], NOZ = TUBE[3][0], NOZR = TUBE[4][1];   // 팬 덮개의 뒤 끝, 바깥 길이 끝나는 곳, 가운데 길이 끝나는 곳과 그 구멍의 반지름
  const SPLIT = 1.45, GOOSE = 1.9, HPC = 2.1, BURN = 3.03, HPT = 3.43, LPT = 3.66, OUT = 4.3;   // 가운데 길이 갈라지는 곳, 저압 압축기의 끝, 고압 압축기·연소실·고압 터빈·저압 터빈이 시작하는 곳, 터빈의 끝 (약도)
  const STAGES = { booster: 3, hpc: 10, hpt: 2, lpt: 7 };   // LEAP-1A 의 날개 줄 수: 저압 압축기 3, 고압 압축기 10, 고압 터빈 2, 저압 터빈 7
  const WALL = [...LIP, ...COWL.slice(1), ...LINER.slice(1, -1).reverse()];   // 엔진 덮개의 벽: 입술 → 겉 → 안쪽 벽
  const DUCT = [...LIP.slice(0, 5).reverse(), ...LINER.slice(1), COWL[7]];   // 공기가 스치는 덮개 안쪽 벽: 입술 끝에서 바깥 길이 끝나는 곳까지
  // 가운데 통의 겉(= 바깥 길의 안쪽 벽). 덮개 밖으로 드러나는 뒤쪽은 모델의 선 그대로이고, 덮개에 가려지는 앞쪽은 바깥 길의 굵기가 고르게 보이도록 모델보다 조금 가늘게 그렸다
  const SHELL = [[SPLIT, .52], [1.62, .6], [GOOSE, .69], [2.3, .78], [2.7, .84], [3.05, .87], ...TUBE.slice(1, 4)];
  // 가운데 길: [z, 안쪽 벽, 바깥 벽]. 압축기에서는 점점 좁아지고, 연소실에서 불룩하고, 터빈에서는 점점 넓어진다
  const CORE = [[SPLIT, .37, .5], [GOOSE, .375, .485], [HPC, .26, .445], [2.5, .285, .41], [BURN, .315, .375], [3.12, .27, .44], [3.34, .27, .44], [HPT, .31, .405], [LPT, .32, .43], [3.95, .37, .52], [OUT, rAt(PLUG, OUT), NOZR], [NOZ, rAt(PLUG, NOZ), NOZR]];
  const AIR = [[0, 0], ...DUCT, [EXIT, rAt(SHELL, EXIT)], ...SHELL.filter(p => p[0] < EXIT).reverse(), [SPLIT - .03, .51], [SPLIT, CORE[0][2]], [SPLIT, CORE[0][1]], ...NOSE.slice().reverse()];   // 찬 공기가 지나는 자리: 들어오는 입구와 바깥 길
  const BODY = [[SPLIT - .03, .51], ...SHELL, TUBE[4], ...CORE.slice(0, -1).reverse().map(r => [r[0], r[2]])];   // 가운데 통의 벽
  const SPIN = [NOSE[NOSE.length - 1], ...CORE.map(r => [r[0], r[1]]), ...PLUG.slice(1)], HUB = [[HUBZ, 0], ...SPIN, [PLUG[3][0], 0]];   // 도는 속: 팬 뒤에서 배기구의 마개 끝까지

  // ── 자른 면에 눕혀 그리는 종이 그림. 면에서 보는 쪽으로 몇 mm 씩 띄워 겹친다. 진하기(opacity)로 나타나게 하려고 모두 비치는 재질로 둔다
  const X = -.004, XL = -.012, XD = -.02, mats = [], faces = [], flat = o => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, ...o }); mats.push(m); return m; };
  const mesh = (p, ix, mat, more) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); for (const k in more) g.setAttribute(k, new THREE.Float32BufferAttribute(more[k], k === 'uv' ? 2 : 3)); g.setIndex(ix); const m = asDeco(new THREE.Mesh(g, mat)); m.renderOrder = 2; m.visible = false; G.add(m); faces.push(m); return m; };
  const face = (P, mat, x = X, both = true) => { const n = P.length, p = [], uv = [], ix = []; for (const s of both ? [1, -1] : [1]) for (const [z, r] of P) { p.push(x, s * r, z); uv.push(z / .2, s * r / .2); } for (const t of THREE.ShapeUtils.triangulateShape(P.map(q => V2(q[0], q[1])), [])) { ix.push(t[0], t[1], t[2]); if (both) ix.push(t[0] + n, t[1] + n, t[2] + n); } return mesh(p, ix, mat, { uv }); };
  // 가운데 길의 한 토막. hue(z, 색) 를 주면 z 를 따라 색이 바뀐다
  const band = (rows, mat, hue) => { const p = [], color = [], ix = [], c = C(0); rows.forEach(([z, a, b], i) => { hue?.(z, c); for (const r of [a, b, -a, -b]) { p.push(X, r, z); color.push(c.r, c.g, c.b); } if (i) { const q = i * 4; for (const o of [0, 2]) ix.push(q - 4 + o, q - 3 + o, q + o, q - 3 + o, q + 1 + o, q + o); } }); return mesh(p, ix, mat, hue ? { color } : {}); };
  const hatch = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, 32, 32); g.strokeStyle = 'rgba(34,48,90,.3)'; g.lineWidth = 2; for (const o of [-32, 0, 32]) { g.beginPath(); g.moveTo(o, 32); g.lineTo(o + 32, 0); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  // 찬 공기는 옅은 파랑, 눌릴수록 짙은 파랑, 타고 나면 따뜻한 색. 연소실은 레버를 밀수록 주황빛으로 달아오른다
  const ICE = C('#dbe7f5'), DEEP = C('#7d9dd0'), GLOW = C('#f7b877'), WARM = C('#fbe3c8'), EMBER = C('#f6d6a6'), FIRE = C('#ff8f2e'), COLD = C('#4a78c2'), DARK = C(INK), HOT = C('#e8452a'), solid = flat({ map: hatch }), burnM = flat({ color: EMBER });
  face(PYLON, flat({ color: '#dedad2' }), X / 2, false).renderOrder = 1.5;   // 걸이는 엔진 단면보다 뒤에 깔린다
  face(AIR, flat({ color: ICE })); face(HUB, flat({ color: '#efe5d3' })); face(WALL, solid); face(BODY, solid);
  band(CORE.filter(r => r[0] <= BURN), flat({ vertexColors: true }), (z, c) => c.lerpColors(ICE, DEEP, (z - SPLIT) / (BURN - SPLIT)));
  band(CORE.filter(r => r[0] >= BURN && r[0] <= HPT), burnM);
  band(CORE.filter(r => r[0] >= HPT), flat({ vertexColors: true }), (z, c) => c.lerpColors(GLOW, WARM, (z - HPT) / (NOZ - HPT)));
  // 축 둘: 긴 것은 팬과 맨 뒤의 저압 터빈을 잇고, 그것을 감싼 짧은 것은 고압 압축기와 고압 터빈을 잇는다
  const LPZ = 4.2, HP = [HPC + .1, LPT - .08]; face([[HUBZ, 0], [HUBZ, .035], [LPZ, .035], [LPZ, 0]], flat({ color: INK }), X * 2); face([[HP[0], .06], [HP[0], .095], [HP[1], .095], [HP[1], .06]], flat({ color: '#8f96ad' }), X * 2);
  // 엔진 뒤에 세운 종이. 몸통과 반대쪽 엔진을 가려서 단면만 또렷이 보이게 한다
  const sheet = paperSheet(90, 50); sheet.rotation.y = -Math.PI / 2; sheet.position.set(FAR, 0, 2.6); G.add(sheet);
  // 잉크 선: 테두리, 날개 줄(도는 것은 짙게, 서 있는 것은 가늘고 흐리게), 축과 날개 줄을 잇는 원판
  const pen = (L, i, P, close) => { for (const s of [1, -1]) for (let k = close ? 0 : 1; k < P.length; k++) { const a = P[(k + P.length - 1) % P.length], b = P[k]; L.seg(i++, XL, s * a[1], a[0], XL, s * b[1], b[0]); } return i; };
  const rim = inkLines(2 * (WALL.length + BODY.length + SPIN.length), INK, 1.8, null, G); rim.done(pen(rim, pen(rim, pen(rim, 0, WALL, true), BODY, true), SPIN));
  const hang = inkLines(PYLON.length, INK, 1.3, null, G); PYLON.forEach((a, i) => { const b = PYLON[(i + 1) % PYLON.length]; hang.seg(i, X / 2, a[1], a[0], X / 2, b[1], b[0]); }); hang.done();
  const rot = [], sta = [], rows = (z0, z1, n, vaneFirst) => { for (let i = 0; i < n; i++) { const a = lerp(z0, z1, (i + .25) / n), b = lerp(z0, z1, (i + .75) / n); rot.push(vaneFirst ? b : a); sta.push(vaneFirst ? a : b); } };
  rows(SPLIT + .05, GOOSE, STAGES.booster); rows(HPC + .02, BURN - .01, STAGES.hpc); rows(HPT + .01, LPT - .01, STAGES.hpt, 1); rows(LPT + .02, OUT, STAGES.lpt, 1);
  const bars = (L, Z) => { let i = 0; for (const z of Z) for (const s of [1, -1]) L.seg(i++, XL, s * (rAt(CORE, z, 1) + .012), z, XL, s * (rAt(CORE, z, 2) - .012), z); L.done(i); return L; };
  const rotors = bars(inkLines(rot.length * 2, INK, 1.8, null, G), rot), vanes = bars(inkLines(sta.length * 2, '#8f96ad', 1, null, G), sta);   // 좁은 화면에서는 서 있는 날개 줄을 빼고 도는 줄을 가늘게 긋는다 (선이 뭉쳐 보인다. draw 에서 정한다)
  const links = inkLines(8, INK, 2.4, null, G), strut = inkLines(2, '#8f96ad', 3, null, G);
  { let i = 0; for (const [z0, r0, z1] of [[HUBZ + .05, .035, SPLIT], [LPZ - .05, .035, 3.98], [HP[0] + .05, .095, HPC + .35], [HP[1] - .05, .095, LPT - .16]]) for (const s of [1, -1]) links.seg(i++, XL, s * r0, z0, XL, s * (rAt(CORE, z1, 1) - .01), z1); links.done(i);
    [1, -1].forEach((s, k) => strut.seg(k, XL, s * (rAt(SHELL, 1.68) + .015), 1.68, XL, s * (rAt(DUCT, 1.76) - .015), 1.76)); strut.done(2); }   // 팬 뒤 바깥 길에 서 있는 날개 줄 (바람을 곧게 편다)

  // ── 공기 알갱이가 다니는 길. 통로의 안팎 가장자리와 빠르기를 z 눈금마다 적어 두고, 알갱이마다 통로의 어느 높이로(s) 언제(p) 떠나는지만 정해 둔다
  const Z0 = -1.3, Z1 = 6.4, DZ = .05, NZ = Math.round((Z1 - Z0) / DZ) + 1, NT = 240, gz = k => Z0 + k * DZ, tab = P => Float32Array.from({ length: NZ }, (_, k) => rAt(P, gz(k))), SHEETC = C('#fbf6ec');
  function lane(rin, rout, v, hue) {   // T = 끝까지 가는 데 걸리는 시간, zt = 그 시간을 NT 로 나눈 눈금마다의 자리, col = 자리마다의 색 (양 끝에서는 종이 색으로 스며든다)
    const vv = tab(v), t = new Float32Array(NZ), zt = new Float32Array(NT + 1), col = new Float32Array(NZ * 3), c = C(0); for (let k = 1; k < NZ; k++) t[k] = t[k - 1] + DZ * 2 / (vv[k - 1] + vv[k]);
    const T = t[NZ - 1]; for (let j = 0, k = 1; j <= NT; j++) { const q = T * j / NT; while (k < NZ - 1 && t[k] < q) k++; zt[j] = gz(k - 1) + DZ * clamp((q - t[k - 1]) / (t[k] - t[k - 1])); }
    for (let k = 0; k < NZ; k++) { const z = gz(k); hue(z, c); c.lerp(SHEETC, 1 - smooth(Z0, Z0 + .6, z) * (1 - smooth(Z1 - .8, Z1, z))).toArray(col, k * 3); }
    return { rin: tab(rin), rout: tab(rout), T, zt, col };
  }
  // 가장자리: 벽에서 조금 띄운다. 엔진 앞에서는 둘레의 공기가 입구로 모여들고, 팬 앞에서 이미 바깥 길로 갈 것과 가운데로 갈 것이 나뉘어 있다
  const M = .03, AHEAD = [[Z0, .42], [0, .42], [NOSE[0][0], .44], [.9, .48], [1.2, .5]], VJET = ENGINE.vCore / ENGINE.vFan;   // VJET: 가운데 길의 공기가 나가는 빠르기 (바깥 길의 공기를 1 로)
  const BY = lane([...AHEAD.map(([z, r]) => [z, r + .02]), ...SHELL.map(([z, r]) => [z, r + M]), [Z1, NOZR + .02]], [[Z0, 1.3], [-.5, 1.17], ...DUCT.map(([z, r]) => [z, r - M]), [NOZ, 1.03], [Z1, .98]],
    [[Z0, .3], [0, .5], [.9, .62], [1.2, .75], [EXIT, 1], [Z1, 1]], (z, c) => c.copy(COLD));
  // 가운데 길의 공기: 눌리며 짙어지고, 연소실에서 느려지며 주황빛이 되고, 터빈을 지나며 빨라져 뜨겁게 나간다
  const CO = lane([[Z0, .03], [NOSE[0][0] - .1, .03], ...NOSE.map(([z, r]) => [z, r + M]), ...CORE.map(r => [r[0], r[1] + .02]), ...PLUG.slice(1).map(([z, r]) => [z, r + .02]), [5.7, .03], [Z1, .03]], [...AHEAD, ...CORE.map(r => [r[0], r[2] - .02]), [Z1, NOZR - .04]],
    [[Z0, .3], [0, .5], [.9, .62], [SPLIT, .6], [HPC, .55], [BURN, .45], [3.13, .3], [3.34, .34], [HPT, .6], [LPT, .9], [OUT, 1.3], [NOZ, VJET], [Z1, VJET]],
    (z, c) => z < BURN ? c.lerpColors(COLD, DARK, clamp((z - SPLIT) / (BURN - SPLIT))) : z < HPT ? c.lerpColors(DARK, FIRE, clamp((z - BURN) / .1)) : c.lerpColors(FIRE, HOT, clamp((z - HPT) / (NOZ - HPT))));
  // 알갱이: 길마다 같은 박자로 떠난다. 바깥 길이 11 줄, 가운데 길이 1 줄이라 12 알 가운데 11 알이 바깥으로 간다 (ENGINE.bpr). 한 바퀴 도는 시간(PERIOD)을 두 길이 함께 써야 그 비율이 지켜진다
  const KD = HQ ? 8 : 6, BPR = ENGINE.bpr, ND = 2 * (BPR + 1) * KD, PERIOD = Math.max(BY.T, CO.T), FLOW = 4.2, dL = [], dS = new Float32Array(ND), dP = new Float32Array(ND), dY = new Float32Array(ND);   // FLOW: 끝까지 밀었을 때 바깥 길의 공기가 화면에서 나가는 빠르기 (m/s)
  { const r = rng(11); let i = 0; for (const y of [1, -1]) for (let l = 0; l <= BPR; l++) { const p0 = r(); for (let j = 0; j < KD; j++, i++) { const core = l === BPR; dL[i] = core ? CO : BY; dY[i] = y; dS[i] = core ? .25 + .5 * r() : (l + .2 + .6 * r()) / BPR; dP[i] = (p0 + (j + .7 * r()) / KD) % 1; } } }
  const dots = inkDots(ND, HQ ? 6.5 : 5.5, G); dots.m.depthTest = false;   // 알갱이는 앞으로 튀어나온 팬 날개에 가리지 않는다
  // 흐르는 쪽을 가리키는 작은 화살촉. 알갱이가 멈춰 있어도(움직임 줄이기) 어디로 가는지 보인다
  const marks = inkLines(16, '#4a78c2', 1.8, null, G), hotMarks = inkLines(4, '#e8452a', 1.8, null, G);
  const mark = (L, i, ln, z, s, a = .09) => { const g = Math.round((z - Z0) / DZ), r = k => lerp(ln.rin[g + k], ln.rout[g + k], s), r0 = r(0), sl = (r(1) - r(-1)) / (2 * DZ); for (const y of [1, -1]) for (const e of [1, -1]) L.seg(i++, XL, y * (r0 + sl * a), z + a, XL, y * (r0 - sl * a + e * a * .8), z - a); return i; };
  marks.done([-.7, .3, 2.5, 4.3].reduce((i, z) => mark(marks, i, BY, z, .5), 0)); hotMarks.done(mark(hotMarks, 0, CO, 5.05, .6)); for (const L of [marks, hotMarks]) { L.m.depthTest = false; L.m.transparent = true; L.o.renderOrder = 5; }

  // ── 힘과 이름표
  const AY = -1.95, ARROW = 2.4, push = paperArrow(GOLD, .3, G), back = paperArrow(SKY, .3, G), nPush = note(tell('엔진은 앞으로', '추력'), 'hand gold'), nBack = note(tell('공기는 뒤로', '배기'), 'hand sky'), nShaft = note(tell('이 막대가 팬을 돌려', '저압 축이 팬을 구동'));
  const TOPY = 1.62, LOWY = -2.55, SHAFTZ = 2.8, STEPS = [[tell('① 빨아들이고', '① 흡입'), .55, fan.position.z, .78], [tell('② 꾹 누르고', '② 압축'), 1.9, 2.5, .35], [tell('③ 불태우고', '③ 연소'), 3.15, 3.23, .355], [tell('④ 내뿜어', '④ 팽창·배기'), 4.5, 4.42, .51]].map(([t, z, tz, tr]) => ({ n: note(t), z, tz, tr }));
  // 이름표에서 그 자리까지 긋는 가는 선과 끝의 점. 팬과 단면 그림 위에 늘 보이게, 맨 나중에 그린다
  const lead = inkLines(5, INK, 1.1, null, G), ends = inkDots(5, 5, G); for (const m of [lead.m, ends.m]) m.depthTest = false; lead.m.transparent = true; lead.o.renderOrder = ends.o.renderOrder = 6;
  // 이름표 넷이 옆으로 나란히 들어가지 않으면 층을 나눠 단다. tiers: 몇 층으로, rise: 한 층의 높이(m)
  const topOf = i => TOPY + i % tiers * rise, draft = () => STEPS.forEach((s, i) => lead.seg(i, XD, topOf(i), s.z, XD, s.tr, s.tz)); let tiers = 1, rise = 0;
  draft(); STEPS.forEach((s, i) => ends.pos.set([XD, s.tr, s.tz], i * 3)); lead.seg(4, XD, LOWY + .12, SHAFTZ, XD, 0, SHAFTZ); ends.pos.set([XD, 0, SHAFTZ], 12); for (let i = 0; i < 5; i++) DARK.toArray(ends.col, i * 3);
  // LINES 는 단면 그림의 선, OVER 는 무엇에도 가리지 않게 그리는 것들. OVER 와 이름표는 자른 면을 마주 볼 때만 보인다 (비행기를 돌려 옆이나 뒤에서 보면 서로 겹치고, 몸통을 뚫고 비쳐 보이므로)
  const LINES = [rim, hang, rotors, links, strut], OVER = [marks, hotMarks, dots, lead, ends], NOTES = [nPush, nBack, nShaft, ...STEPS.map(s => s.n)], v1 = V(), v2 = V();
  let clock = 0, open = 0, shown = -1, tags = 0, E;

  // 읽을거리: 미는 힘은 그 힘으로 들 수 있는 무게(톤)로 적는다. 3톤 아래는 반 톤씩
  const tons = f => { const t = f / G0 / 1000; return t < 3 ? Math.round(t * 2) / 2 : Math.round(t); }, ELEPHANT = 6;   // 큰 코끼리 한 마리가 6톤쯤
  // 세는 말. 단위가 붙은 숫자(12톤, 13바퀴)는 숫자로 적고, 몇 개 가운데 몇 개는 말로 적는다
  const COUNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두', '열세'], PART = ['', '하나는', '둘은', '셋은', '넷은', '다섯은', '여섯은', '일곱은', '여덟은', '아홉은', '열은'], coldPct = Math.round(engineAt().share * 100);
  const power = gauge('engine-bar', n => tell(`끝까지 밀 때의 ${n}%. 그 가운데 팬이 민 찬 바람이 ${coldPct}%`, `최대 추력의 ${n}%. 그 가운데 팬의 몫이 ${coldPct}%`));
  bar.style.setProperty('--fan', `${(engineAt().share * 100).toFixed(1)}%`);
  const fV = fact('engine-v');
  function show(lev) {
    shown = lev; const e = E = engineAt(lev / 100), t = tons(e.thrust), rps = Math.round(e.rpm1 / 60), m = lev <= 10 ? 0 : lev < 70 ? 1 : lev < 100 ? 2 : 3;
    oT.textContent = tell(`${t}톤`, `${(e.thrust / 1000).toFixed(0)}kN`); oR.textContent = tell(`1초에 ${rps}바퀴`, `${Math.round(e.rpm1 / 10) * 10}rpm`); oA.textContent = tell(`1초에 약 ${Math.round(e.mdot / 10 - 1e-6) * 10}kg`, `약 ${Math.round(e.mdot / 10 - 1e-6) * 10}kg/s`);   // 어림값이라 딱 가운데면 내려 적는다
    power(e.thrust / ENGINE.thrust); input.setAttribute('aria-valuetext', tell(`미는 힘 ${t}톤, 팬은 1초에 ${rps}바퀴`, `추력 ${(e.thrust / 1000).toFixed(0)}킬로뉴턴, 팬은 1초에 ${rps}바퀴`));
    fV(`약 ${Math.round(e.vFan / 10) * 10}m/s`); say(m || `0:${rps}`, [tell(`살살 돌 때도 팬은 1초에 ${rps}바퀴나 돌아.`, `저출력에서도 팬은 1초에 ${rps}바퀴 돕니다.`), tell(`공기 알갱이 ${COUNT[BPR + 1]} 개 가운데 ${COUNT[BPR]} 개는 바깥 길로 가. 불 속으로는 한 개만 가.`, `바이패스비 ${BPR}:1. 들어온 공기의 ${BPR + 1}분의 ${BPR}는 연소실을 거치지 않고 바깥 통로로 나갑니다.`),
      tell(`미는 힘 열 가운데 ${PART[Math.round(e.share * 10)]} 팬이 민 찬 바람이야. 뜨거운 불은 팬을 돌리는 일을 해.`, `어림하면 추력의 ${Math.round(e.share * 100)}%를 팬이 만듭니다. 연소 가스는 주로 터빈을 돌려 팬과 압축기를 구동합니다.`), tell(`끝까지 밀었어! 엔진 하나가 ${t}톤, 코끼리 ${COUNT[Math.round(t / ELEPHANT)]} 마리를 들 만큼 세게 밀어.`, `최대 이륙 추력입니다. 엔진 하나가 ${(e.thrust / 1000).toFixed(0)}kN, 약 ${t}톤의 힘을 냅니다.`)][m]);
  }
  // ── 옆에 서 보기: 엔진이 얼마나 큰지 일곱 살 아이와 견준다. 도는 엔진 앞에 사람을 세우지 않으려고, 엔진을 끄고 덮개를 닫아 비행기를 땅에 세운 다음에 아이가 나온다
  const kidH = PEOPLE.CAST.kid.H, tall = 2 * Math.max(...NAC.cowl.map(p => p[0])), ground = -A320.axisUp, axis = eng.position.y - ground, standY = PAPER_Y + A320.axisUp, ENGX = eng.position.x, ENGZ = eng.position.z;   // tall: 덮개의 높이 / axis: 땅에서 엔진 축까지
  const kidG = new THREE.Group(), kidM = new THREE.Mesh(PEOPLE.person(PEOPLE.CAST.kid), PEOPLE.mat); kidG.position.set(ENGX - 2.75, ground, ENGZ + .9); kidG.visible = false; kidM.rotation.y = .55; kidM.castShadow = kidM.receiveShadow = true; kidG.add(kidM); decoP.add(kidG);   // 다른 덧그림과 달리 종이에 그림자를 드리운다
  const rule = inkLines(6, INK, 1.4, null, decoP), KID_AT = V(ENGX - 3.2, ground + kidH, ENGZ + 1.3), ENG_AT = V(ENGX - 1.62, ground + axis + tall / 2, ENGZ + 1.1), nKid = note(tell('일곱 살, 120cm', '키 120cm 어린이')), nTall = note(tell(`엔진 약 ${tall.toFixed(1)}m`, `엔진 덮개 약 ${tall.toFixed(1)}m`));
  { let n = 0; for (const [p, h] of [[KID_AT, kidH], [ENG_AT, tall]]) { rule.seg(n++, p.x, p.y - h, p.z, p.x, p.y, p.z); for (const y of [p.y - h, p.y]) rule.seg(n++, p.x - .09, y, p.z + .09, p.x + .09, y, p.z - .09); } rule.done(n); }
  const BESIDE = { shot: { az: -138, el: 7, d: 15, x: ENGX - .35, up: standY - 2, z: ENGZ + .1 }, phone: { d: 12, x: ENGX - 1.25, z: ENGZ + .8, up: standY - 2.35, box: [.25, .25] } }, btn = $('engine-beside'), panel = btn.closest('.ctl'), veil = $('veil'); let beside = false, near = 0, veiled = false;
  function stand(v) { if (v === beside) return; beside = v; panel.classList.toggle('beside', v); btn.textContent = v ? tell('엔진 속 보기', '단면 보기') : tell('옆에 서 보기', '크기 견주기'); if (v) say('beside', tell('지금은 엔진을 껐어. 엔진의 키는 일곱 살 친구 둘을 쌓은 것보다 커!', `엔진을 끈 상태입니다. 덮개의 높이는 키 120cm 어린이의 약 ${(tall / kidH).toFixed(1)}배입니다.`)); else shown = -1; }
  btn.addEventListener('click', () => { stand(!beside); if (CH[chNow].id === 'engine') lookFrom(shotOf(CH[chNow])); });
  const read = () => { const lev = +input.value; if (lev !== shown) show(lev); return E; };   // 레버를 읽는다. 바뀌었을 때만 다시 셈하고 조작판의 글을 고친다
  read();
  return {
    shot: () => beside ? BESIDE : undefined, enter() { input.value = input.defaultValue; stand(false); read(); }, leave() { stand(false); },
    // 팬은 끝까지 밀면 1초에 64바퀴를 돌지만, 화면에서는 그 빠르기를 그대로 그릴 수 없다 (날개 18장이 한 장면에 반 칸 넘게 돌면 멈추거나 거꾸로 도는 것처럼 보인다). 그 한계까지만 돌리고 진짜 숫자는 조작판에 적는다
    drive(want) { want.bob = 0; if (beside) { want.fan = 0; want.gear = 1; want.y = standY; } else want.fan = 3.6 * read().n; },
    draw(on, dt, now) {
      near = !on ? 0 : CALM ? +beside : clamp(near + (beside ? dt : -dt) / .9); const w = on * (1 - smooth(0, .8, near)), kid = on * smooth(.55, 1, near);   // 옆에 설 때는 단면을 먼저 닫고, 그다음에 아이가 나온다
      kidG.visible = kid > 0; kidG.scale.setScalar(Math.max(.001, kid)); rule.show(kid); nKid.at(decoP.localToWorld(v1.copy(KID_AT)), kid, 0, -18); nTall.at(decoP.localToWorld(v1.copy(ENG_AT)), kid, 0, -18);
      if (veiled !== (beside && on > .5)) { veiled = !veiled; veil.classList.toggle('on', veiled); } if (veiled) veil.style.height = NARROW() ? `${Math.round(seat.T + 44)}px` : '';   // 글 뒤로 몸통이 지나가므로 종이를 한 겹 깐다
      open = w > 0 ? smooth(0, .5, w) : 0; const k = smooth(.5, 1, w), see = k && k * smooth(.35, .7, -G.worldToLocal(v2.copy(camera.position)).normalize().x);   // 먼저 덮개 바깥에서 축까지 잘라 들어가고, 다 자른 다음에 단면 그림이 나타난다
      v1.set(1, 0, 0).transformDirection(body.matrixWorld); cut.setFromNormalAndCoplanarPoint(v1, body.localToWorld(v2.set(eng.position.x - (w > 0 ? FAR * (1 - open) : 1e4), 0, 0)));
      for (const m of faces) m.visible = k > 0; pylon.visible = !k; for (const m of mats) m.opacity = k; sheet.visible = k > 0; sheet.material.opacity = .93 * k; for (const L of LINES) L.show(k); for (const L of OVER) L.show(see); const nar = NARROW(), fine = HQ && !nar; vanes.show(fine ? k : 0); if (!fine) rotors.m.linewidth *= 1.4 / 1.8;
      if (!k) { push.put(v1, v1, 0, 0); back.put(v1, v1, 0, 0); for (const n of NOTES) n.at(v1, 0); return; }
      const e = read();
      burnM.color.lerpColors(EMBER, FIRE, clamp(lerp(.12, 1, shown / 100) * (CALM ? 1 : 1 + .07 * Math.sin(now * .013))));   // 연소실의 불빛. 살짝 일렁인다
      // 알갱이: 빠르기도, 1초에 지나가는 수도 팬이 도는 빠르기를 따른다
      if (!CALM) clock = (clock + dt * e.n * FLOW) % PERIOD;
      let n = 0; for (let i = 0; i < ND; i++) {
        const L = dL[i]; let t = clock + dP[i] * PERIOD; if (t >= PERIOD) t -= PERIOD; if (t >= L.T) continue;
        const u = t / L.T * NT, j = u | 0, z = L.zt[j] + (L.zt[j + 1] - L.zt[j]) * (u - j), g = (z - Z0) / DZ, a = Math.min(g | 0, NZ - 2), f = g - a, q = n * 3, c = a * 3;
        dots.pos[q] = XD; dots.pos[q + 1] = dY[i] * lerp(lerp(L.rin[a], L.rin[a + 1], f), lerp(L.rout[a], L.rout[a + 1], f), dS[i]); dots.pos[q + 2] = z; dots.col[q] = L.col[c]; dots.col[q + 1] = L.col[c + 1]; dots.col[q + 2] = L.col[c + 2]; n++;
      } dots.done(n);
      // 엔진은 앞으로, 공기는 뒤로. 두 화살표는 길이가 같다 (주고받는 힘은 크기가 같다). 길이는 미는 힘을 따르되, 아주 작을 때도 화살표인 줄은 알아보게 그린다
      const len = Math.max(.45, ARROW * e.thrust / ENGINE.thrust);
      push.put(v1.set(XD * 3, AY, 2.3), v2.set(0, 0, -1), len, k); back.put(v1.set(XD * 3, AY, 3.3), v2.set(0, 0, 1), len, k);
      // 이름표가 옆으로 나란히 들어갈 자리가 있는지: 가장 가까운 두 이름표 사이(1.25m)가 화면에서 몇 점인지 본다
      const px = z => G.localToWorld(v1.set(XD, TOPY, z)).project(camera).x * canvas.clientWidth / 2, wide = Math.abs(px(3.15) - px(1.9)), was = rise; tiers = wide > 108 ? 1 : wide > 48 ? 2 : 3; rise = tiers > 1 ? 27 / wide * 1.25 : 0; const tight = tiers > 1, count = tight ? 4 : 5;
      nPush.at(G.localToWorld(v1.set(XD, LOWY, 2.3 - ARROW / 2)), see, 0, 16); nBack.at(G.localToWorld(v1.set(XD, LOWY, 3.3 + ARROW / 2)), see, 0, 16); nShaft.at(G.localToWorld(v1.set(XD, LOWY, SHAFTZ)), tight ? 0 : see, 0, 16);
      if (rise || was || tags !== count) { draft(); tags = count; lead.done(count); ends.done(count); }   // 층의 높이는 카메라를 따라 바뀌므로 그때마다 선도 다시 긋는다. 자리가 모자라면 축을 가리키는 이름표와 그 선을 뺀다
      STEPS.forEach((s, i) => s.n.at(G.localToWorld(v1.set(XD, topOf(i), s.z)), see, 0, -14));
    },
    get state() { const lever = +input.value / 100, e = engineAt(lever); return { lever, n: e.n, thrust: e.thrust, share: e.share, rps: e.rpm1 / 60, mdot: e.mdot, cut: open, beside: near }; },
  };
})();
