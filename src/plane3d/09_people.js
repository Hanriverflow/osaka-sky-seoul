// ---------------------------------------------------------------------
//  접은 종이 사람: 조종사, 승객, 엔진 옆의 아이 (시안: design/sian-11-people-folded.jpg)
//  사람은 -z(기수 쪽)를 보고 서거나 앉는다. 단위 m, 발밑이 y = 0. 모든 면을 평평하게 두어 종이를 접은 것처럼 보이게 한다
//  여기서는 모양만 만든다. 조종실과 객실에 앉히는 일은 12_inside, 엔진 옆에 세우는 일은 12_engine 이 한다
// ---------------------------------------------------------------------
const PEOPLE = (() => {
  const SKIN = '#f0c79c', INK2 = '#22305a', SHOE = '#2f3140';
  const OCT = [[1, .5], [.55, 1], [-.55, 1], [-1, .5], [-1, -.5], [-.55, -1], [.55, -1], [1, -.5]], HEX = [[1, 0], [.5, .9], [-.5, .9], [-1, 0], [-.5, -.9], [.5, -.9]], BOX = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  // 옷본을 이어 붙이는 틀. bend 를 걸면 그 뒤로 그리는 점을 허리(y0)에서 뒤로 눕힌다
  function folder(seed) {
    const pos = [], col = [], r = rng(seed); let lean = 0, y0 = 0;
    const put = p => { const y = p[1] - y0, z = p[2]; pos.push(p[0], y0 + y * Math.cos(lean) - z * Math.sin(lean), z * Math.cos(lean) + y * Math.sin(lean)); };
    const face = (P, c) => { const k = .965 + r() * .07; for (let i = 2; i < P.length; i++) for (const p of [P[0], P[i - 1], P[i]]) { put(p); col.push(c.r * k, c.g * k, c.b * k); } };   // 접은 면마다 밝기가 아주 조금 다르다
    // 길 path 를 따라 고리를 놓고 잇는다: [x, y, z, 반폭, 반두께, 고리가 보는 쪽(없으면 위)]
    const loft = (path, color, ring = HEX, caps = 3) => { const c = C(color), R = path.map(([x, y, z, w, d, n]) => { const u = V(1, 0, 0), v = V().crossVectors(u, V(...(n || [0, 1, 0])).normalize()).normalize(); return ring.map(([a, b]) => [x + a * w, y + v.y * b * d, z + v.z * b * d]); });
      for (let i = 1; i < R.length; i++) ring.forEach((_, k) => { const q = (k + 1) % ring.length; face([R[i - 1][k], R[i - 1][q], R[i][q], R[i][k]], c); }); if (caps & 1) face(R[0], c); if (caps & 2) face(R[R.length - 1], c); };
    return { loft, face: (P, c) => face(P, C(c)), bend(a, y) { lean = a; y0 = y; }, done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; } };
  }
  // o: H 키 / kid 아이 비율 / top, bottom, inner 옷 색 / short 반소매 / skirt / shorts / pilot / cap / hair 모양, hairC 색 / seat 앉은 자리의 높이(없으면 선다) / lean 등받이 각 / hands 손을 둘 곳 [왼손(x<0), 오른손]
  function person(o) {
    const { H, kid } = o, f = folder(Math.round(H * 1000) + (o.seed || 0)), sit = o.seat !== undefined, leg = (kid ? .43 : .455) * H, tor = (kid ? .29 : .315) * H, hd = (kid ? .24 : .2) * H, hy = sit ? o.seat : leg, sh = hy + tor, W = kid ? .108 * H : .118 * H, lean = sit ? o.lean ?? .15 : 0, mid = (a, b, k) => a.map((q, i) => lerp(q, b[i], k));
    // 다리와 치마, 신
    const hipX = .05 * H, knee = .27 * H, shin = Math.min(.265 * H, sit ? o.seat - .03 : 9), ky = hy + .045 * H, fz = sit ? -.29 * H : 0, foot = sit ? Math.max(0, ky - shin - .03 * H) : 0;
    const shoe = x => f.loft([[x, foot + .001, fz - .028 * H, .027 * H, .068 * H], [x, foot + .024 * H, fz - .024 * H, .027 * H, .062 * H], [x, foot + .042 * H, fz + .008 * H, .022 * H, .03 * H]], SHOE, BOX);
    for (const s of [-1, 1]) { const x = s * hipX, pant = o.skirt || o.shorts ? SKIN : o.bottom; shoe(x);
      if (!sit) { f.loft([[x, .03 * H, .004 * H, .031 * H, .034 * H], [x, .25 * H, 0, .037 * H, .042 * H], [x, leg, 0, .049 * H, .058 * H]], pant); if (o.shorts) f.loft([[x, .29 * H, 0, .05 * H, .056 * H], [x, leg, 0, .05 * H, .062 * H]], o.bottom); }
      else { const A = [x, ky, .03 * H], K = [x, ky, -knee], N = [x, foot + .03 * H, fz + .004 * H], j = [0, .7, -.7]; f.loft([[...N, .025 * H, .029 * H], [x, ky - .06 * H, -knee + .002 * H, .032 * H, .037 * H]], pant); f.loft([[x, ky - .062 * H, -knee, .033 * H, .038 * H], [...K, .037 * H, .05 * H, j], [...A, .05 * H, .05 * H, [0, 0, 1]]], o.shorts || o.skirt ? SKIN : pant); if (o.shorts) f.loft([[x, ky, -.17 * H, .045 * H, .05 * H, [0, 0, 1]], [...A, .053 * H, .054 * H, [0, 0, 1]]], o.bottom); } }
    if (o.skirt) { if (!sit) f.loft([[0, .17 * H, 0, .118 * H, .085 * H], [0, leg + .03 * H, 0, .085 * H, .06 * H]], o.bottom, OCT); else f.loft([[0, foot + .12 * H, fz + .015 * H, .108 * H, .05 * H], [0, ky - .03 * H, -knee - .004 * H, .1 * H, .052 * H], [0, ky + .008 * H, -knee + .03 * H, .098 * H, .055 * H, [0, .8, .6]], [0, ky, .04 * H, .1 * H, .055 * H, [0, 0, 1]]], o.bottom, OCT); }
    // 몸통. 앞섶이 열린 옷은 안에 받쳐 입은 옷이 한 줄 보인다
    f.bend(lean, hy); const D = W * .58, T = [[hy + (sit ? .05 : o.skirt ? 0 : -.03) * H, .84, 1], [hy + tor * .3, .8, .95], [hy + tor * .74, 1, 1.02], [hy + tor * .95, .84, .8], [hy + tor * 1.02, .42, .5]], front = (y) => { let i = 1; while (i < T.length - 1 && y > T[i][0]) i++; const a = T[i - 1], b = T[i]; return -D * lerp(a[2], b[2], clamp((y - a[0]) / (b[0] - a[0]))); };
    f.loft([[0, hy - (sit ? .005 : .05) * H, 0, W * .8, D * .93], [0, hy + tor * .22, 0, W * .8, D * .93]], o.bottom, OCT); f.loft(T.map(([y, w, d]) => [0, y, 0, W * w, D * d]), o.top, OCT);
    const strip = (y1, y2, w1, w2, c, off) => { const n = 4; for (let i = 0; i < n; i++) { const a = lerp(y1, y2, i / n), b = lerp(y1, y2, (i + 1) / n), wa = lerp(w1, w2, i / n), wb = lerp(w1, w2, (i + 1) / n); f.face([[-wa, a, front(a) - off], [wa, a, front(a) - off], [wb, b, front(b) - off], [-wb, b, front(b) - off]], c); } };
    if (o.inner) strip(T[0][0] + .002, sh, W * .24, W * .3, o.inner, .004);
    if (o.pilot) { strip(hy + tor * .3, hy + tor * .9, W * .17, W * .1, INK2, .006); f.loft([[0, hy + tor * .97, front(hy + tor * .97) - .004, W * .13, .012], [0, hy + tor * .88, front(hy + tor * .88) - .006, W * .09, .012]], INK2, BOX); }
    f.loft([[0, sh - .01 * H, .004 * H, .034 * H, .034 * H], [0, sh + .05 * H, 0, .032 * H, .034 * H]], SKIN);   // 목
    // 팔. 앉으면 손을 무릎이나 조종간에 둔다
    f.bend(0, 0); const back = y => (y - hy) * Math.sin(lean), hands = o.hands || (sit ? [-1, 1].map(s => [s * .06 * H, hy + .115 * H, -.17 * H]) : [-1, 1].map(s => [s * W * 1.24, leg - .045 * H, -.01 * H]));
    [-1, 1].forEach((s, i) => { const h = hands[i], S = [s * W * .98, sh - .035 * H, back(sh - .035 * H)], E = sit ? [s * W * 1.2, Math.max(h[1] + .01, sh - .19 * H), S[2] * .5 - .025 * H] : [s * W * 1.16, sh - .175 * H, .006 * H], dir = (a, b) => a.map((q, k) => q - b[k]), d1 = dir(S, E), d2 = dir(E, h), dm = d1.map((q, k) => q + d2[k]), cuff = mid(S, E, .72);
      const long = !o.short; f.loft([[...E, .024 * H, .026 * H, dm], [...S, .03 * H, .032 * H, d1]], long ? o.top : SKIN); f.loft([[...mid(E, h, .86), .02 * H, .021 * H, d2], [...E, .0245 * H, .0265 * H, dm]], long ? o.top : SKIN); f.loft([[...h, .012 * H, .016 * H, d2], [...mid(h, E, .1), .021 * H, .024 * H, d2], [...mid(h, E, .26), .016 * H, .017 * H, d2]], SKIN);
      if (o.short) f.loft([[...cuff, .036 * H, .038 * H, d1], [...S, .034 * H, .036 * H, d1]], o.top); f.loft([[...S, .034 * H, .036 * H, d1], [s * W * .74, sh - .004 * H, back(sh), .03 * H, .034 * H, [s * -.6, .8, 0]]], o.top);
      if (o.pilot) f.loft([[s * W * .8, sh - .004 * H, back(sh), W * .22, .026 * H], [s * W * .72, sh + .008 * H, back(sh), W * .18, .022 * H]], INK2, BOX); });
    // 머리: 턱에서 정수리까지. 앞면은 평평한 한 면이고 거기에 눈을 찍는다
    const hy0 = sh + .022 * H, z0 = back(sh) * .92 - .006 * H, at = (y, w, d, z = 0) => [0, hy0 + y * hd, z0 + z * hd, w * hd, d * hd];
    f.loft([at(0, .2, .22, -.05), at(.16, .33, .37), at(.5, .39, .42), at(.86, .34, .37), at(1, .2, .22)], SKIN, OCT);
    for (const s of [-1, 1]) { const x = s * .15 * hd, y = hy0 + .47 * hd, z = z0 - .42 * hd - .003, a = .034 * hd; f.face([0, 1, 2, 3, 4, 5].map(k => [x + a * Math.cos(k * 1.047), y + a * 1.25 * Math.sin(k * 1.047), z]), INK2); if (o.hair !== 'bob') f.loft([[x / .15 * .4, hy0 + .4 * hd, z0 + .02 * hd, .045 * hd, .06 * hd], [x / .15 * .41, hy0 + .55 * hd, z0 + .02 * hd, .05 * hd, .075 * hd]], SKIN, BOX); }
    const hc = o.hairC, low = o.hair === 'bob' ? .02 : o.hair === 'short' ? .3 : .2; f.loft([at(low, .4, .26, .2), at(.45, .445, .33, .17), at(.72, .44, .36, .13)], hc, OCT); f.loft([at(.66, .43, .45, .02), at(.88, .41, .43, .03), at(1.06, .24, .27, .04)], hc, OCT);
    if (o.hair === 'bob') for (const s of [-1, 1]) f.loft([[s * .385 * hd, hy0 + .06 * hd, z0 + .02 * hd, .07 * hd, .24 * hd], [s * .4 * hd, hy0 + .72 * hd, z0, .06 * hd, .3 * hd]], hc, BOX);
    if (o.hair === 'bun') f.loft([at(.82, .1, .1, .42), at(.95, .19, .19, .46), at(1.12, .17, .17, .46), at(1.2, .08, .08, .46)], hc);
    if (o.hair === 'tail') f.loft([at(-.22, .05, .05, .56), at(.02, .14, .13, .56), at(.3, .11, .1, .46)], hc);
    if (o.cap) { f.loft([at(.76, .46, .48, .02), at(.92, .47, .49, .02)], '#d9a441', OCT); f.loft([at(.8, .475, .495, .02), at(1, .49, .51, .02), at(1.14, .56, .58, .03), at(1.22, .4, .42, .05)], INK2, OCT); f.face([[-.36, .82, -.42], [.36, .82, -.42], [.24, .74, -.74], [-.24, .74, -.74]].map(([x, y, z]) => [x * hd, hy0 + y * hd, z0 + z * hd]), '#1a2547'); }
    return f.done();
  }
  const BROWN = '#4a3b35', BLACK = '#33302f', GREY = '#8d8c8f', uni = { top: '#f1eee6', bottom: '#263560', short: true, pilot: true };
  const CAST = {
    kid: { H: 1.2, kid: true, top: '#ee6a4d', bottom: '#2a3a64', short: true, shorts: true, hair: 'bob', hairC: BROWN }, captain: { H: 1.76, ...uni, hair: 'short', hairC: BLACK, cap: true }, mate: { H: 1.66, ...uni, hair: 'tail', hairC: BLACK },
    woman: { H: 1.63, top: '#e0a94a', inner: '#f6efdf', bottom: '#2a3a64', skirt: true, hair: 'bob', hairC: BROWN }, man: { H: 1.73, top: '#5f7fae', bottom: '#cbb994', hair: 'short', hairC: BLACK }, granny: { H: 1.54, top: '#7f9d63', inner: '#f6efdf', bottom: '#7d7a7c', skirt: true, hair: 'bun', hairC: GREY },
  };
  return { person, CAST, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }) };
})();

// 객실의 승객: 옷과 머리가 다른 열 가지 모습과, 열 가운데 저마다의 몫(share). 옷 색은 종이와 비행기의 색에 맞춰 차분하게 골랐다
const PASSENGERS = (() => {
  const { CAST } = PEOPLE, sit = { seat: .425, lean: .16 }, wear = (who, list, seed) => list.map(([top, bottom, hairC, share], i) => ({ ...CAST[who], top, bottom, hairC, seed: seed + i, share, ...sit }));
  return [
    ...wear('man', [['#5f7fae', '#cbb994', '#33302f', 15], ['#c9d3df', '#2f3f69', '#4a3b35', 13], ['#8d7f6c', '#3b4358', '#33302f', 12], ['#8fa39a', '#8a8578', '#8d8c8f', 9]], 0),
    ...wear('woman', [['#e0a94a', '#2a3a64', '#4a3b35', 15], ['#d98a74', '#5c5a66', '#33302f', 13], ['#e9e2d2', '#8a97b5', '#4a3b35', 11]], 9),
    { ...CAST.granny, share: 6, ...sit }, { ...CAST.kid, share: 4, ...sit }, { ...CAST.kid, top: '#6f9fd0', hair: 'short', hairC: '#33302f', seed: 20, share: 4, ...sit },
  ];
})();
