// ---------------------------------------------------------------------
//  종이에 그린 설계도와 종이학. 비행기를 통째로 보여 주는 첫 장과 셋째 장에만 나온다
//  설계도는 모델과 같은 치수(A320, FUS, WG)로 긋는다
// ---------------------------------------------------------------------
const sheet = (() => {
  const G = new THREE.Group(), draft = new THREE.Group(); draft.rotation.y = HOME.az * D2R; deco.add(draft); scene.add(G);   // draft: 처음 보는 자리에서 x 가 오른쪽, −z 가 먼 쪽
  const fine = inkLines(420, '#7d89ab', 1.15, null, draft), thin = inkLines(60, '#9aa4bf', .8, null, draft); let nf = 0, nt = 0;
  // 위에서 본 그림: 기수가 왼쪽. (st, 옆으로 나간 거리) → 종이 위의 자리
  const K = .38, OX = -28.6, OZ = 5.2, at = (st, x) => V(OX + st * K, 0, OZ + x * K), wing = (st, x) => at(st - ST(0), x), poly = (P, close) => { nf = inkPath(fine, nf, P, close); };
  const line = (a, b) => { nt = inkPath(thin, nt, [a, b]); }, arrowed = (a, b) => { line(a, b); const d = b.clone().sub(a).normalize(), n = V(-d.z, 0, d.x); for (const [p, s] of [[a, 1], [b, -1]]) for (const k of [-1, 1]) line(p, p.clone().addScaledVector(d, s * .55).addScaledVector(n, k * .2)); };
  const hull = Array.from({ length: 41 }, (_, i) => { const st = LEN * (i / 40) ** 1.35; return [st, fusAt(st)[0]]; }); for (const m of [1, -1]) poly(hull.map(([st, w]) => at(st, m * w)));
  for (const m of [1, -1]) {
    const W = WG.filter(s => s[0] >= A320.fusW / 2 - .01), t = W[W.length - 1]; poly([...W.map(s => wing(s[2], m * s[0])), wing(t[2] + t[3] * .75, m * A320.span / 2), wing(t[2] + t[3], m * A320.span / 2), ...[...W].reverse().map(s => wing(s[2] + s[3], m * s[0]))]);
    poly(W.map(s => wing(s[2] + s[3] * .73, m * s[0])));                             // 플랩과 에일러론의 경첩선
    const a = tAt(1.1), b = tAt(A320.tailSpan / 2); poly([wing(a[2], m * a[0]), wing(b[2], m * b[0]), wing(b[2] + b[3], m * b[0]), wing(a[2] + a[3], m * a[0])]); poly([wing(a[2] + a[3] * .7, m * a[0]), wing(b[2] + b[3] * .7, m * b[0])]);
    const E = A320.engFront; poly([at(E, m * (A320.engX - 1.1)), at(E, m * (A320.engX + 1.1)), at(E + 1.3, m * (A320.engX + 1.32)), at(E + 3.6, m * (A320.engX + 1.12)), at(E + 3.6, m * (A320.engX - 1.12)), at(E + 1.3, m * (A320.engX - 1.32))], true);
  }
  for (let i = 0; i < 24; i++) { const a = -1.6 + i * 1.72; line(at(a, 0), at(a + (i % 2 ? .35 : 1.15), 0)); }                       // 가운데 선
  arrowed(at(0, 21), at(LEN, 21)); for (const st of [0, LEN]) line(at(st, 19.8), at(st, 22));                                    // 길이
  arrowed(at(-2.6, -A320.span / 2), at(-2.6, A320.span / 2)); for (const m of [1, -1]) line(at(-3.4, m * A320.span / 2), at(-1.2, m * A320.span / 2));   // 날개 폭
  fine.done(nf); thin.done(nt); draft.position.y = PAPER_Y + .01;
  // 접은 종이학
  const g = new THREE.BufferGeometry(), T = [[0, 0, .7], [-.42, .72, 0], [0, 0, -.7], [0, 0, .7], [.42, .72, 0], [0, 0, -.7], [0, 0, .7], [-.42, .72, 0], [0, 1.12, 0], [0, 0, .7], [.42, .72, 0], [0, 1.12, 0], [0, 0, -.7], [-.42, .72, 0], [0, 1.12, 0], [0, 0, -.7], [.42, .72, 0], [0, 1.12, 0],
    [-.18, .62, .55], [-.18, .62, -.55], [-1.95, 1.5, -.1], [.18, .62, .55], [.18, .62, -.55], [1.95, 1.62, -.1], [-.14, .3, .5], [0, .62, .3], [0, 1.95, 1.5], [.14, .3, .5], [0, .62, .3], [0, 1.95, 1.5], [0, 1.95, 1.5], [0, 1.62, 1.22], [0, 1.45, 2.0], [-.14, .3, -.5], [0, .62, -.3], [0, 1.9, -1.7], [.14, .3, -.5], [0, .62, -.3], [0, 1.9, -1.7]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(T.flat(), 3)); g.computeVertexNormals(); const mat = new THREE.MeshStandardMaterial({ color: '#dedad2', roughness: .85, side: THREE.DoubleSide }), birds = [];
  for (const [x, z, s, turn] of [[10.5, 13.2, 1, 2.3], [18.5, 7.5, .72, 1.1], [16.5, 12.6, .6, 3.6]]) { const b = new THREE.Mesh(g, mat); b.position.set(x, 0, z).applyAxisAngle(V(0, 1, 0), HOME.az * D2R); b.position.y = PAPER_Y; b.rotation.y = HOME.az * D2R + turn; b.userData.s = s; G.add(b); birds.push(b); }
  // 휴대폰에서는 설계도를 비행기 아래의 빈 곳으로 옮긴다. 눕힌 휴대폰에서는 왼쪽이 글로 차 있어서 설계도를 뺀다
  const off = V(), UP = V(0, 1, 0);
  const show = w => { const nar = NARROW(); off.set(nar ? 23 : 0, 0, nar ? 17 : 0).applyAxisAngle(UP, HOME.az * D2R); draft.position.x = off.x; draft.position.z = off.z; draft.visible = !SIDEWAYS(); off.set(nar ? -5 : 0, 0, nar ? -1 : 0).applyAxisAngle(UP, HOME.az * D2R); G.position.copy(off);
    fine.show(w); thin.show(w); G.visible = w > .01; for (const b of birds) b.scale.setScalar(Math.max(.001, b.userData.s * w)); };
  show.crane = () => new THREE.Mesh(g.clone(), mat);   // 마무리 장에서 날아다닐 종이학
  return show;
})();
