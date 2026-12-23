// ---------------------------------------------------------------------
//  비행기 (단위 m 로 만들고 0.001 배). 기수 −Z, 오른쪽 날개 +X
// ---------------------------------------------------------------------
const LEN = 44.5, plane = new THREE.Group(), body = new THREE.Group();
plane.add(body);
plane.rotation.order = 'YXZ';
body.scale.setScalar(.001);
scene.add(plane);
const canv = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const LS = HQ ? 2 : 1,
  liv = canv(4096 * LS, 1024 * LS),
  livE = canv(2048, 512),
  livT = new THREE.CanvasTexture(liv),
  livET = new THREE.CanvasTexture(livE);
for (const t of [livT, livET]) {
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
}
const PX = 4096 / LEN, PY = 1024 / 13.2;
function crane(c, s) { // 종이학 문양
  const P = (a, f) => {
    c.fillStyle = f;
    c.beginPath();
    a.forEach(([x, y], i) => i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s));
    c.closePath();
    c.fill();
  };
  P([[-.1, .1], [.28, .12], [.08, .42]], '#fff');
  P([[-.1, .1], [.08, .42], [-.62, -.32]], '#ffe9da');
  P([[.28, .12], [.08, .42], [.66, -.42]], '#ffdcc8');
  P([[-.62, -.32], [-.5, -.24], [-.82, -.12]], '#fff');
  P([[-.06, .12], [.2, .14], [.3, -.78]], '#fff');
  P([[-.06, .12], [.1, .2], [-.24, -.6]], '#ffe2d2');
}
const regNo = () => {
  const n = nameOf(), a = /^[a-z ]+$/i.test(n) ? n.replace(/ /g, '').toUpperCase().slice(0, 6) : 'KIX';
  return `${a}-${gift.date ? gift.date.slice(5, 7) + gift.date.slice(8, 10) : 'ICN'}`;
};
function paintLivery() {
  const c = liv.getContext('2d'), e = livE.getContext('2d'), r = rng(12);
  c.setTransform(LS, 0, 0, LS, 0, 0);
  e.setTransform(.5, 0, 0, .5, 0, 0);
  c.fillStyle = '#f7f6f2';
  c.fillRect(0, 0, 4096, 1024);
  e.fillStyle = '#14161c';
  e.fillRect(0, 0, 4096, 1024);
  for (const side of ['R', 'L']) {
    // 옆면 좌표: 왼쪽은 기수→꼬리, 오른쪽은 꼬리→기수 순서로 읽힌다. (m, m)
    const set = (g) => {
      const k = g === e ? .5 : LS;
      if (side === 'L') g.setTransform(PX * k, 0, 0, -PY * k, 0, 768 * k);
      else g.setTransform(-PX * k, 0, 0, PY * k, 4096 * k, 256 * k);
    };
    const X = (m) => side === 'L' ? m : LEN - m;
    set(c);
    set(e); // m = 기수에서의 거리
    const wave = (m, k = 0) => 1.32 + k - .22 * Math.sin(m * .16) - 3. * smooth(23, 43, m);
    const gr = c.createLinearGradient(X(0), 0, X(LEN), 0);
    gr.addColorStop(0, '#ffab80');
    gr.addColorStop(.42, '#ef6a4c');
    gr.addColorStop(.8, '#cf4a63');
    gr.addColorStop(1, '#7d4b9c');
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(X(0), 1.25);
    for (let m = 0; m <= LEN; m += .25) c.lineTo(X(m), wave(m));
    c.lineTo(X(LEN), 3.35);
    c.lineTo(X(0), 3.35);
    c.closePath();
    c.fill();
    for (const [k, w, col] of [[-.27, .13, '#ffd2a4'], [-.5, .055, '#f3a27f']]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      for (let m = 0; m <= LEN; m += .25) c.lineTo(X(m), wave(m, k));
      c.stroke();
    }
    // 꼬리로 날아가는 작은 종이학들
    for (
      const [m, y, s, a] of [[27.2, .36, .42, -.1], [29.6, -.12, .55, -.24], [32.3, -.02, .5, -.12], [
        34.6,
        .5,
        .72,
        -.3,
      ], [37.8, .1, .62, -.42]]
    ) {
      c.save();
      c.translate(X(m), y + (m > 30 ? .9 : .7));
      c.rotate(side === 'L' ? a : a);
      crane(c, s);
      c.restore();
    }
    // 패널 이음새, 리벳
    c.strokeStyle = 'rgba(40,48,66,.17)';
    c.lineWidth = .014;
    for (let m = 3.6; m < 42; m += 1.86) {
      c.beginPath();
      c.moveTo(X(m), -3.3);
      c.lineTo(X(m), 3.3);
      c.stroke();
    }
    for (const y of [-2.45, -1.35, .98, 2.15]) {
      c.beginPath();
      c.moveTo(X(4), y);
      c.lineTo(X(41), y);
      c.stroke();
    }
    c.fillStyle = 'rgba(40,48,66,.13)';
    for (let m = 3.6; m < 42; m += 1.86) {
      for (let y = -3.2; y < 3.3; y += .13) {
        c.fillRect(X(m) - .06, y, .018, .018);
        c.fillRect(X(m) + .045, y, .018, .018);
      }
    }
    for (let i = 0; i < 26; i++) {
      const m = 5 + r() * 34, y = 1.5 + r() * 1.6;
      c.strokeStyle = 'rgba(40,48,66,.22)';
      c.lineWidth = .016;
      c.strokeRect(X(m), y, .22 + r() * .5, .16 + r() * .3);
    }
    for (let i = 0; i < 50; i++) {
      const m = 14 + r() * 26, y = 1.9 + r() * 1.3;
      c.fillStyle = `rgba(52,34,34,${.035 * r()})`;
      c.fillRect(X(m), y, (side === 'L' ? 1 : -1) * (.6 + r() * 2.6), .02 + r() * .05);
    }
    for (let m = 6.6, i = 0; m < 35; m += .533, i++) {
      if (Math.abs(m - 15.6) < .45 || Math.abs(m - 25.6) < .45) continue;
      c.fillStyle = '#c9cdd3';
      c.beginPath();
      c.roundRect(X(m) - .165, -.64, .33, .47, .14);
      c.fill();
      c.fillStyle = '#8d949f';
      c.beginPath();
      c.roundRect(X(m) - .14, -.615, .28, .42, .125);
      c.fill();
      const g = c.createLinearGradient(0, -.58, 0, -.22);
      g.addColorStop(0, '#0d141f');
      g.addColorStop(1, '#27364b');
      c.fillStyle = g;
      c.beginPath();
      c.roundRect(X(m) - .115, -.59, .23, .37, .105);
      c.fill();
      if ((i * 7 + (side === 'L' ? 3 : 0)) % 5 === 0) {
        c.fillStyle = 'rgba(226,222,212,.85)';
        c.beginPath();
        c.roundRect(X(m) - .115, -.59, .23, .15 + (i % 3) * .07, .07);
        c.fill();
      }
      const on = (Math.sin(i * 12.9898 + (side === 'L' ? 1 : 5)) * 43758.5) % 1;
      e.fillStyle = Math.abs(on) > .22 ? '#ffcf8e' : '#4a3318';
      e.beginPath();
      e.roundRect(X(m) - .115, -.59, .23, .37, .105);
      e.fill();
    }
    for (const m of [4.95, 15.6, 25.6, 36.6]) {
      const big = m < 5 || m > 36, w = big ? .41 : .3, y0 = big ? -1.02 : -.92, h = big ? 1.86 : 1.2;
      c.strokeStyle = 'rgba(70,78,94,.75)';
      c.lineWidth = .03;
      c.beginPath();
      c.roundRect(X(m) - w, y0, w * 2, h, .14);
      c.stroke();
      c.fillStyle = '#1b2536';
      c.beginPath();
      c.roundRect(X(m) - .08, -.5, .16, .22, .07);
      c.fill();
      c.fillStyle = 'rgba(70,78,94,.8)';
      c.fillRect(X(m) + (side === 'L' ? .12 : -.3), .16, .18, .07);
    }
    c.strokeStyle = 'rgba(70,78,94,.5)';
    c.lineWidth = .025;
    for (const m of [10.6, 30.4]) c.strokeRect(X(m) - .92, 1.06, 1.84, 1.24);
    // 조종실 창
    c.fillStyle = '#20262f';
    c.beginPath();
    c.moveTo(X(1.48), -1.62);
    c.lineTo(X(2.1), -.96);
    c.lineTo(X(3.5), -.8);
    c.lineTo(X(3.86), -1.16);
    c.lineTo(X(2.84), -2.1);
    c.lineTo(X(2.0), -3.32);
    c.lineTo(X(1.36), -3.32);
    c.closePath();
    c.fill();
    c.fillStyle = '#0b111b';
    for (
      const q of [[[1.55, -1.72], [2.02, -1.16], [2.1, -2.0], [1.9, -3.32], [1.44, -3.32]], [
        [2.13, -1.06],
        [2.72, -.96],
        [2.78, -1.98],
        [2.2, -2.0],
      ], [[2.84, -.94], [3.44, -.88], [3.72, -1.15], [2.9, -1.96]]]
    ) {
      c.beginPath();
      q.forEach(([m, y], i) => i ? c.lineTo(X(m), y) : c.moveTo(X(m), y));
      c.closePath();
      c.fill();
    }
    // 이름, 등록번호
    const label = shipOf();
    c.fillStyle = '#22305a';
    c.font = '700 1.32px "Gowun Batang", AppleMyungjo, serif';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.save();
    c.translate(X(11), -.9);
    const w = c.measureText(label).width;
    if (w > 7.6) c.scale(7.6 / w, 1);
    c.fillText(label, 0, 0);
    c.restore();
    c.font = '700 .5px Arial, sans-serif';
    c.fillText(regNo(), X(33.2), -.88);
    c.fillStyle = 'rgba(40,48,66,.7)';
    for (const [m, y] of [[2.9, .42], [3.25, .62], [2.5, .75]]) {
      c.beginPath();
      c.arc(X(m), y, .05, 0, 7);
      c.fill();
    }
  }
  livT.needsUpdate = livET.needsUpdate = true;
}
// 판금이 아주 조금 울렁이는 느낌. 하늘이 비칠 때 진짜 금속판처럼 보인다
const wavy = (m, amp = 1) => {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvOb=position;',
    );
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>\n{ vec3 q=vOb*vec3(2.1,2.1,1.69); vec3 k=vec3(sin(q.z*2.+sin(q.y*1.7)),sin(q.z*2.6+q.y*1.3),sin(q.y*2.4+q.x*1.9))*${
        (.0065 * amp).toFixed(5)
      }; normal=normalize(normal+k); }`,
    ).replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;');
  };
  m.customProgramCacheKey = () => 'wavy' + amp;
  return m;
};
const paint = (color, o = {}) =>
  wavy(
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: .36,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: .07,
      side: THREE.DoubleSide,
      ...o,
    }),
  );
const matBody = paint('#fff', {
  map: livT,
  emissive: '#fff',
  emissiveMap: livET,
  emissiveIntensity: 0,
  side: THREE.FrontSide,
});
const wingC = canv(1024, 2048), wingT = new THREE.CanvasTexture(wingC);
wingT.colorSpace = THREE.SRGBColorSpace;
wingT.anisotropy = 16;
{
  const c = wingC.getContext('2d'), r = rng(8), W = 1024, H = 2048, Y = (x) => H - x / 18.4 * H;
  c.fillStyle = '#c3c8cf';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#b3b9c2';
  c.fillRect(150, 0, 480, H);
  c.fillStyle = '#cbd0d7';
  c.fillRect(630, 0, 394, H);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(${r() < .5 ? '70,78,92' : '240,242,246'},${.05 * r()})`;
    c.fillRect(r() * W, r() * H, 20 + r() * 160, 1 + r() * 7);
  }
  c.strokeStyle = 'rgba(48,56,70,.5)';
  c.lineWidth = 2;
  for (const x of [150, 300, 455, 630, 812]) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  c.lineWidth = 1.4;
  for (let x = 1.6; x < 17; x += .74) {
    c.beginPath();
    c.moveTo(150, Y(x));
    c.lineTo(812, Y(x));
    c.stroke();
  }
  c.fillStyle = 'rgba(48,56,70,.4)';
  for (let x = 1.7; x < 17; x += .09) for (const q of [156, 294, 306, 449, 461, 624]) c.fillRect(q, Y(x), 2.4, 2);
  c.strokeStyle = 'rgba(48,56,70,.35)';
  for (let x = 2.2; x < 16; x += .74) {
    c.beginPath();
    c.ellipse(226, Y(x), 24, 26, 0, 0, 7);
    c.stroke();
  }
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(40,46,58,.62)';
  for (const x of [12.5, 16.1]) {
    c.beginPath();
    c.moveTo(740, Y(x));
    c.lineTo(1024, Y(x));
    c.stroke();
  }
  c.beginPath();
  c.moveTo(740, Y(12.5));
  c.lineTo(740, Y(16.1));
  c.stroke();
  c.strokeStyle = '#8e2f2a';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(640, Y(1.6));
  c.lineTo(640, Y(12.4));
  c.stroke();
  c.save();
  c.translate(690, Y(6));
  c.rotate(Math.PI / 2);
  c.fillStyle = 'rgba(120,34,30,.8)';
  c.font = '700 22px Arial';
  for (let i = 0; i < 6; i++) c.fillText('NO STEP', i * 210 - 500, 0);
  c.restore();
}
const matWing = paint('#fff', { map: wingT, roughness: .5, metalness: .1, clearcoat: .45, clearcoatRoughness: .25 }),
  matGrey = paint('#c6cbd2', { roughness: .48, clearcoat: .4, clearcoatRoughness: .25 }),
  matMetal = new THREE.MeshStandardMaterial({ color: '#cfd4db', roughness: .2, metalness: 1, side: THREE.DoubleSide }),
  matSteel = new THREE.MeshStandardMaterial({
    color: '#8d9299',
    roughness: .38,
    metalness: .9,
    side: THREE.DoubleSide,
  });
const matDark = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: .62, side: THREE.DoubleSide }),
  matTyre = new THREE.MeshStandardMaterial({ color: '#191a1c', roughness: .88 }),
  matCoral = paint('#e8593b'),
  matWhite = paint('#f7f6f2');
const put3 = (g, mat, parent = body) => {
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};
const geoOf = (p, uv, ix) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
};
const FUS = [
  [0, .02, -.66],
  [.004, .34, -.64],
  [.012, .66, -.585],
  [.026, 1.0, -.47],
  [.046, 1.36, -.31],
  [.072, 1.7, -.14],
  [.105, 1.93, -.04],
  [.142, 2.0, 0],
  [.19, 2.0, 0],
  [.64, 2.0, 0],
  [.71, 1.93, .07],
  [.79, 1.68, .3],
  [.87, 1.28, .66],
  [.94, .82, 1.02],
  [.985, .42, 1.26],
  [1, .2, 1.34],
];
const fusAt = (u) => {
  let i = 1;
  while (i < FUS.length - 1 && u > FUS[i][0]) i++;
  const p = FUS[Math.max(0, i - 2)],
    a = FUS[i - 1],
    b = FUS[i],
    q = FUS[Math.min(FUS.length - 1, i + 1)],
    h = b[0] - a[0],
    f = (u - a[0]) / h,
    r = [];
  for (const k of [1, 2]) {
    const m0 = i > 1 ? (b[k] - p[k]) / (b[0] - p[0]) * h : (b[k] - a[k]),
      m1 = i < FUS.length - 1 ? (q[k] - a[k]) / (q[0] - a[0]) * h : (b[k] - a[k]),
      f2 = f * f,
      f3 = f2 * f;
    r.push((2 * f3 - 3 * f2 + 1) * a[k] + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * b[k] + (f3 - f2) * m1);
  }
  return r;
};
(function fuselage() {
  const us = [];
  for (let i = 0; i <= 34; i++) us.push(.17 * (i / 34) ** 1.9);
  for (let i = 1; i <= 16; i++) us.push(.17 + .47 * i / 16);
  for (let i = 1; i <= 30; i++) us.push(.64 + .36 * i / 30);
  const M = 72, p = [], uv = [], ix = [];
  us.forEach((u, i) => {
    const [r, y] = fusAt(u);
    for (let j = 0; j <= M; j++) {
      const a = j / M * 2 * Math.PI;
      p.push(r * Math.sin(a), y + r * 1.035 * Math.cos(a), (u - .5) * LEN);
      uv.push(u, j / M);
      if (i && j) {
        const q = i * (M + 1) + j;
        ix.push(q, q - M - 2, q - 1, q, q - M - 1, q - M - 2);
      }
    }
  });
  const g = geoOf(p, uv, ix), nr = g.attributes.normal;
  const c = 40 * (M + 1) + 18;
  if (nr.getX(c) * p[c * 3] < 0) {
    g.index.array.reverse();
    g.computeVertexNormals();
  }
  for (let i = 0; i < us.length; i++) {
    const a = i * (M + 1),
      b = a + M,
      x = nr.getX(a) + nr.getX(b),
      y = nr.getY(a) + nr.getY(b),
      z = nr.getZ(a) + nr.getZ(b),
      l = Math.hypot(x, y, z) || 1;
    nr.setXYZ(a, x / l, y / l, z / l);
    nr.setXYZ(b, x / l, y / l, z / l);
  }
  put3(g, matBody);
  // 날개와 몸통이 만나는 배 부분의 볼록한 덮개
  const q = [], qu = [], qi = [], NZ2 = 40, NA = 36;
  for (let i = 0; i <= NZ2; i++) {
    const z = lerp(-9.2, 7.2, i / NZ2), b = smooth(-9.2, -5.6, z) * (1 - smooth(2.6, 7.2, z));
    for (let j = 0; j <= NA; j++) {
      const a = Math.PI + lerp(-1.95, 1.95, j / NA),
        e = Math.abs(a - Math.PI),
        k = smooth(1.95, .95, e),
        rr = 1.985 + b * k * lerp(.42, .62, smooth(.2, 1.1, e) * smooth(1.6, 1.1, e));
      q.push(rr * Math.sin(a) * (1 + .05 * b * k), rr * 1.035 * Math.cos(a), z);
      qu.push(z / LEN + .5, a / (2 * Math.PI));
      if (i && j) {
        const n = i * (NA + 1) + j;
        qi.push(n, n - 1, n - NA - 2, n, n - NA - 2, n - NA - 1);
      }
    }
  }
  const bg = geoOf(q, qu, qi);
  if (bg.attributes.normal.getY(20 * (NA + 1) + 18) > 0) {
    bg.index.array.reverse();
    bg.computeVertexNormals();
  }
  put3(bg, matBody);
})();
const foil = (c) => 5 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4),
  up = (c) => foil(c) * 1.18,
  lo = (c) => -foil(c) * .82;
const cosp = (a, b, n) =>
  Array.from(
    { length: n + 1 },
    (_, i) => a + (b - a) * (1 - Math.cos(i / n * Math.PI / 2 * (a > .3 ? 2 : 1))) / (a > .3 ? 2 : 1),
  );
const ringFull = [
  ...cosp(0, 1, 15).map((c) => [c, up(c)]),
  ...cosp(0, 1, 15).reverse().slice(1, -1).map((c) => [c, lo(c)]),
];
const ringCut = [
  ...cosp(0, .8, 13).map((c) => [c, up(c)]),
  [.8, up(.8)],
  [.735, lo(.735)],
  ...cosp(0, .735, 12).reverse().slice(0, -1).map((c) => [c, lo(c)]),
];
const ringFlap = [
  [.725, .0],
  [.728, up(.75) * .42],
  [.75, up(.75) * .72],
  [.79, up(.79) * .84],
  [.84, up(.84) * .98],
  [.9, up(.9)],
  [.95, up(.95)],
  [1, .0008],
  [1, -.0008],
  [.95, lo(.95)],
  [.9, lo(.9)],
  [.82, lo(.82)],
  [.75, lo(.75)],
  [.732, lo(.75) * .7],
];
const ringSlat = [
  [.05, lo(.05)],
  [.028, lo(.028)],
  [.012, lo(.012)],
  [.003, lo(.003)],
  [0, 0],
  [.004, up(.004)],
  [.015, up(.015)],
  [.035, up(.035)],
  [.07, up(.07)],
  [.11, up(.11)],
  [.15, up(.15)],
];
function loft(secs, ring, mat, mirror = 1, o = {}) { // 단면 [x, y, 앞전z, 시위, 두께비] 을 이어 날개를 만든다
  const R = ring.length, p = [], uv = [], ix = [], P0 = o.pivot || [0, 0, 0], n = o.open ? R - 1 : R, off = o.off || 0;
  secs.forEach((s, i) => {
    const a = secs[Math.max(0, i - 1)],
      b = secs[Math.min(secs.length - 1, i + 1)],
      tx = b[0] - a[0],
      ty = b[1] - a[1],
      l = Math.hypot(tx, ty),
      nx = -ty / l,
      ny = tx / l;
    ring.forEach(([c, t], j) => {
      const h = t * s[4] * s[3] + Math.sign(t) * off,
        x = s[0] + nx * h,
        y = s[1] + ny * h,
        z = s[2] + c * s[3] - (c < .01 ? off : 0);
      p.push(x * mirror - P0[0], y - P0[1], z - P0[2]);
      uv.push(...(o.uvf ? o.uvf(x, y, z) : [c, clamp(s[0] / 18.4)]));
      if (i && j < n) {
        const q = i * R + j, m = i * R + (j + 1) % R;
        ix.push(q, m, q - R, m, m - R, q - R);
      }
    });
  });
  if (!o.open) {
    for (const [e, f] of [[(secs.length - 1) * R, 0], [0, 1]]) {
      for (let j = 1; j < R - 1; j++) {
        f ? ix.push(e, e + j, e + j + 1) : ix.push(e, e + j + 1, e + j);
      }
    }
  }
  if (mirror < 0) ix.reverse();
  return put3(geoOf(p, uv, ix), mat, o.parent);
}
const WG = [[1.2, -1.25, -5.2, 8.4, .135], [2.6, -1.1, -4.4, 7.2, .13], [6.2, -.76, -2.25, 4.75, .118], [
  11.5,
  -.16,
  .6,
  3.05,
  .108,
], [16.4, .5, 3.2, 1.7, .1]];
const wingAt = (x) => {
  let i = 1;
  while (i < WG.length - 1 && x > WG[i][0]) i++;
  const a = WG[i - 1], b = WG[i], f = (x - a[0]) / (b[0] - a[0]);
  return a.map((v, k) => lerp(v, b[k], f));
};
const secsOf = (a, b) => [a, ...WG.map((w) => w[0]).filter((x) => x > a + .1 && x < b - .1), b].map(wingAt);
const finC = canv(1024, 1024), finT = new THREE.CanvasTexture(finC);
finT.colorSpace = THREE.SRGBColorSpace;
finT.anisotropy = 16;
{
  const c = finC.getContext('2d');
  c.scale(2, 2);
  const g = c.createLinearGradient(0, 512, 300, 0);
  g.addColorStop(0, '#7d4b9c');
  g.addColorStop(.42, '#d9546c');
  g.addColorStop(.8, '#f27c52');
  g.addColorStop(1, '#ffb67c');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  c.globalAlpha = .1;
  c.strokeStyle = '#fff';
  c.lineWidth = 2;
  for (let j = 0; j < 9; j++) {
    for (let i = -1; i < 9; i++) {
      for (const k of [14, 24, 34]) {
        c.beginPath();
        c.arc(i * 68 + (j % 2) * 34, j * 62 + 40, k, Math.PI, 0);
        c.stroke();
      }
    }
  }
  c.globalAlpha = 1;
  c.strokeStyle = 'rgba(30,20,50,.3)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(372, 512);
  c.lineTo(452, 0);
  c.stroke();
  for (const y of [130, 260, 390]) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(512, y);
    c.stroke();
  }
  c.translate(286, 262);
  crane(c, 132);
}
const matFin = paint('#fff', { map: finT, emissive: '#fff', emissiveMap: finT, emissiveIntensity: 0 }),
  fans = [],
  flaps = [],
  slats = [],
  spoil = [],
  legs = [],
  wheels = [];
const lathe = (pts, mat, par, seg = 56) => {
  const o = put3(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg), mat, par);
  o.rotation.x = Math.PI / 2;
  return o;
};
const spinT = (() => {
  const c = canv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#23262d';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#eceae4';
  g.lineWidth = 13;
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = i / 60 * 5.2, y = 250 - i / 60 * 190;
    g.lineTo(a / 6.283 * 256, y);
  }
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
})();
const bladeG = (() => {
  const p = [], uv = [], ix = [], n = 9;
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      r = lerp(.27, .985, f),
      tw = lerp(.5, 1.12, f),
      ch = lerp(.2, .36, Math.sin(f * 2.2)),
      sw = .07 * Math.sin(f * 3.1);
    for (const [k, e] of [[-.5, 0], [0, .018], [.5, 0]]) {
      const a = k * ch, s = Math.sin(tw), c = Math.cos(tw);
      p.push(a * s + e * c + sw * .3, r, a * c - e * s + sw);
      uv.push(k + .5, f);
    }
    if (i) {
      const q = i * 3;
      ix.push(q, q + 1, q - 3, q + 1, q - 2, q - 3, q + 1, q + 2, q - 2, q + 2, q - 1, q - 2);
    }
  }
  return geoOf(p, uv, ix);
})();
const matBlade = new THREE.MeshStandardMaterial({
  color: '#4a5059',
  roughness: .34,
  metalness: .75,
  side: THREE.DoubleSide,
});
for (const m of [1, -1]) {
  loft([wingAt(1.2), wingAt(2.35)], ringFull, matWing, m);
  loft(secsOf(2.35, 12.5), ringCut, matWing, m);
  loft([wingAt(12.5), wingAt(16.4)], ringFull, matWing, m);
  loft(
    [
      [16.4, .5, 3.2, 1.7, .1],
      [17.0, .64, 3.56, 1.5, .1],
      [17.45, .92, 3.92, 1.33, .1],
      [17.72, 1.34, 4.3, 1.17, .1],
      [17.87, 1.95, 4.75, 1, .1],
      [17.98, 2.7, 5.28, .74, .1],
      [18.06, 3.15, 5.66, .5, .1],
    ],
    ringFull,
    matCoral,
    m,
  );
  loft(
    [[.2, .92, 15.0, 4.7, .1], [3.2, 1.22, 16.95, 3.15, .1], [6.2, 1.52, 18.9, 1.6, .1], [6.35, 1.54, 19.2, 1.2, .08]],
    ringFull,
    matGrey,
    m,
  );
  const mv = (a, b, ring, mat, c, o = {}) => {
    const A = wingAt(a),
      B = wingAt(b),
      P = (s) => [s[0] * m, s[1], s[2] + c * s[3]],
      p0 = P(A),
      p1 = P(B),
      g = new THREE.Group();
    g.position.set(...p0);
    body.add(g);
    loft(secsOf(a, b), ring, mat, m, { pivot: p0, parent: g, ...o });
    return { g, p0: V(...p0), ax: V(...p1).sub(V(...p0)).normalize(), m, ch: A[3] };
  };
  flaps.push(mv(2.4, 6.15, ringFlap, matWing, .735), mv(6.25, 12.45, ringFlap, matWing, .735));
  slats.push(
    mv(2.9, 5.35, ringSlat, matMetal, 0, { open: 1, off: .014 }),
    mv(6.6, 16.2, ringSlat, matMetal, 0, { open: 1, off: .014 }),
  );
  for (const [a, b] of [[3.3, 5.0], [6.4, 8.2], [8.26, 10.1], [10.16, 12.2]]) {
    const g = new THREE.Group(),
      A = wingAt(a),
      B = wingAt(b),
      P = (s, c, e) => V(s[0] * m, s[1] + up(c) * s[4] * s[3] + e, s[2] + c * s[3]),
      p0 = P(A, .61, .012),
      q = [P(A, .61, .012), P(A, .795, .012), P(B, .61, .012), P(B, .795, .012)].map((v) => v.sub(p0));
    g.position.copy(p0);
    body.add(g);
    const pp = [], uu = [];
    for (const [k, e] of [[0, 0], [1, 0], [2, 0], [3, 0], [0, -.03], [1, -.012], [2, -.03], [3, -.012]]) {
      pp.push(q[k].x, q[k].y + e, q[k].z);
      uu.push(k % 2 ? .79 : .61, (k < 2 ? a : b) / 18.4);
    }
    const ix = [0, 1, 2, 2, 1, 3, 4, 6, 5, 5, 6, 7, 1, 5, 3, 3, 5, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 6, 3, 7];
    if (m < 0) ix.reverse();
    put3(geoOf(pp, uu, ix).toNonIndexed(), matWing, g).geometry.computeVertexNormals();
    spoil.push({ g, ax: q[2].clone().normalize(), m });
  }
  for (const x of [4.4, 8.35, 11.9]) {
    const s = wingAt(x), o = put3(new THREE.SphereGeometry(1, 20, 14), matGrey);
    o.scale.set(.17, .22, x < 5 ? 1.6 : 1.3);
    o.position.set(x * m, s[1] - .17 - .012 * s[3], s[2] + s[3] * .84);
    o.rotation.x = .07;
  }
  // 엔진
  const e = new THREE.Group();
  e.position.set(m * 5.9, -2.24, -5.1);
  body.add(e);
  lathe(
    [[.985, .62], [.98, .4], [1.0, .2], [1.04, .07], [1.1, 0], [1.17, .03], [1.225, .14], [1.255, .3]],
    matMetal,
    e,
  );
  lathe(
    [[1.255, .3], [1.3, .7], [1.325, 1.25], [1.32, 1.9], [1.28, 2.6], [1.2, 3.2], [1.13, 3.62], [1.1, 3.63], [
      1.12,
      3.2,
    ]],
    matWhite,
    e,
  );
  lathe([[1.327, 1.18], [1.3275, 1.42]], matCoral, e);
  lathe([[.985, .62], [1.0, 1.2], [.98, 2.2], [1.12, 3.2]], matDark, e);
  lathe([[1.0, 1.5], [.02, 1.5]], matDark, e);
  lathe([[.9, 2.6], [.88, 3.4], [.76, 4.1], [.62, 4.62], [.6, 4.62], [.6, 3.9]], matSteel, e);
  lathe([[.46, 4.1], [.4, 4.7], [.22, 5.2], [.02, 5.5]], matSteel, e);
  for (const y of [1.0, 2.15]) {
    const s = put3(new THREE.TorusGeometry(1.322 - (y > 2 ? .012 : 0), .004, 4, 60), matDark, e);
    s.position.z = y;
  }
  const fan = new THREE.Group();
  fan.position.z = .98;
  for (let i = 0; i < 18; i++) {
    const b = put3(bladeG, matBlade, fan);
    b.rotation.z = i / 18 * 2 * Math.PI;
    b.receiveShadow = false;
  }
  const cone = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[.31, .12], [.285, .0], [.23, -.16], [.14, -.32], [.05, -.42], [.004, -.44]].map(([r, z]) =>
        new THREE.Vector2(r, z)
      ),
      32,
    ),
    new THREE.MeshStandardMaterial({ map: spinT, roughness: .4, side: THREE.DoubleSide }),
  );
  cone.rotation.x = Math.PI / 2;
  fan.add(cone);
  e.add(fan);
  fans.push(fan);
  const ps = new THREE.Shape(
      [
        [.75, 1.24],
        [1.7, 1.62],
        [2.75, 1.8],
        [4.1, 1.72],
        [6.4, 1.42],
        [6.6, 1.24],
        [5.2, .72],
        [4.2, .6],
        [3.4, .86],
        [2.6, 1.1],
      ].map((p) => new THREE.Vector2(...p)),
    ),
    py = put3(
      new THREE.ExtrudeGeometry(ps, {
        depth: .16,
        bevelEnabled: true,
        bevelThickness: .1,
        bevelSize: .06,
        bevelSegments: 3,
      }),
      matGrey,
      e,
    );
  py.rotation.y = -Math.PI / 2;
  py.position.set(.08, 0, 0);
  const st = put3(new THREE.BoxGeometry(.02, .34, .85), matWhite, e);
  st.position.set(-m * 1.02, .98, 1.5);
  st.rotation.z = m * .82;
}
loft(
  [[0, 1.45, 9.4, 10.0, .02], [0, 1.95, 11.3, 8.2, .05], [0, 2.5, 13.0, 6.75, .095], [0, 5.4, 15.75, 4.65, .1], [
    0,
    8.3,
    18.45,
    2.75,
    .1,
  ], [0, 8.42, 18.75, 2.3, .07]],
  ringFull,
  matFin,
  1,
  { uvf: (x, y, z) => [clamp((z - 11.6) / 9.8), clamp((y - 1.5) / 6.9)] },
);
for (const [z, y, h] of [[-9.6, 2.06, .34], [-1.5, 2.06, .3], [-6.2, -2.08, -.32], [9.5, -2.0, -.3]]) {
  const a = put3(new THREE.BoxGeometry(.025, Math.abs(h), .3), matWhite);
  a.position.set(0, y + h / 2, z);
  a.rotation.x = h > 0 ? .35 : -.35;
}
{
  const d = put3(new THREE.SphereGeometry(1, 24, 12), matWhite);
  d.scale.set(.42, .27, 1.25);
  d.position.set(0, 2.07, 2.2);
}
// 착륙 장치: 실제처럼 접혀 들어간다
for (
  const [x, z, r, y, W] of [[-3.8, 1.5, .585, -1.05, .46], [3.8, 1.5, .585, -1.05, .46], [0, -16.3, .39, -1.62, .25]]
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  body.add(g);
  const L = y + 3.9 - r,
    cyl = (a, b, r0, mat = matSteel) => {
      const A = V(...a), B = V(...b), c = put3(new THREE.CylinderGeometry(r0, r0, A.distanceTo(B), 14), mat, g);
      c.position.copy(A).lerp(B, .5);
      c.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize());
      return c;
    },
    k = x ? 1 : .72;
  cyl([0, .1, 0], [0, -L * .55, 0], .125 * k, matGrey);
  cyl([0, -L * .5, 0], [0, -L, 0], .085 * k, matMetal);
  cyl([-W, -L, 0], [W, -L, 0], .07 * k);
  cyl([0, -L * .5, .12 * k], [0, -L * .72, .34 * k], .03);
  cyl([0, -L * .72, .34 * k], [0, -L * .95, .1 * k], .03);
  if (x) cyl([0, -L * .45, 0], [-Math.sign(x) * 1.35, .05, 0], .055, matGrey);
  else cyl([0, -L * .45, 0], [0, .05, 1.0], .045, matGrey);
  for (const d of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(d * W, -L, 0);
    g.add(w);
    const t = put3(new THREE.TorusGeometry(r * .73, r * .27, 14, 34), matTyre, w);
    t.rotation.y = Math.PI / 2;
    t.scale.z = x ? 1.25 : 1.1;
    const h = put3(new THREE.CylinderGeometry(r * .56, r * .56, r * .42, 24), matGrey, w);
    h.rotation.z = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const b = put3(new THREE.CylinderGeometry(r * .07, r * .07, r * .45, 8), matDark, w), a = i / 6 * 6.283;
      b.rotation.z = Math.PI / 2;
      b.position.set(0, Math.cos(a) * r * .34, Math.sin(a) * r * .34);
    }
    wheels.push(w);
  }
  if (x) {
    const d = put3(new THREE.BoxGeometry(.05, L * .72, .95), matCoral, g);
    d.position.set(Math.sign(x) * .34, -L * .36, 0);
    d.rotation.z = Math.sign(x) * .06;
  } else {for (const s of [-1, 1]) {
      const d = put3(new THREE.BoxGeometry(.03, .42, 1.7), matCoral);
      d.position.set(s * .42, -1.98, z + .5);
      d.rotation.z = s * -.12;
      legs.doors = [...(legs.doors || []), d];
    }}
  legs.push({ g, x, y });
}
// 부드러운 빛 점: 항행등, 활주로등, 다리 조명 모두 이것으로 그린다
const ADD = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  },
  MIXB = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  };
const GV =
  /* glsl */ `attribute vec3 color; attribute float size; uniform vec3 uCam; uniform float uPx,uMin,uMax; varying vec3 vC; varying float vA;
void main(){ vec4 w=modelMatrix*vec4(position,1.); float d=distance(w.xz,uCam.xz); w.y-=d*d/${
    (2 * EARTH).toFixed(1)
  }; vec4 v=viewMatrix*w; float s=size*uPx/max(-v.z,.001); vA=min(1.,s/uMin); vA*=vA*exp(-d*.012); gl_PointSize=clamp(s,uMin,uMax); vC=color; gl_Position=projectionMatrix*v; }`;
const GF =
  `uniform float uI; varying vec3 vC; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*5.)*(1.-r); if(a<.002)discard; gl_FragColor=vec4(vC*uI*max(vA,.12)*a*2.2,0.); }`;
function glow(pts, { min = 2.2, max = 46 } = {}) {
  const g = new THREE.BufferGeometry(), c = [], s = [], p = [];
  for (const q of pts) {
    p.push(q.p.x, q.p.y, q.p.z);
    c.push(...q.c);
    s.push(q.s);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      vertexShader: GV,
      fragmentShader: GF,
      uniforms: { uCam: U.uCam, uPx: U.uPx, uMin: { value: min }, uMax: { value: max }, uI: { value: 1 } },
      ...ADD,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 8;
  return m;
}
const nav = glow([{ p: V(-17.9, .95, 3.9), c: [3, .15, .1], s: .0013 }, {
    p: V(17.9, .95, 3.9),
    c: [.1, 2.6, .5],
    s: .0013,
  }, { p: V(0, 1.4, 22.5), c: [2, 2, 2], s: .0009 }]),
  strobe = glow([{ p: V(-18, 1.2, 4.6), c: [5, 5.4, 6], s: .0042 }, { p: V(18, 1.2, 4.6), c: [5, 5.4, 6], s: .0042 }]),
  beacon = glow([{ p: V(0, 2.25, -2), c: [5, .3, .15], s: .0028 }, { p: V(0, -2.75, 0), c: [5, .3, .15], s: .0028 }]),
  land = glow([{ p: V(-2.5, -1.2, -5), c: [5, 4.8, 4.2], s: .005 }, {
    p: V(2.5, -1.2, -5),
    c: [5, 4.8, 4.2],
    s: .005,
  }]),
  noseL = glow([{ p: V(0, -2.7, -16.6), c: [4, 3.8, 3.4], s: .0034 }]);
body.add(nav, strobe, beacon, land, noseL);

// 비행운
const TR = 90,
  trailG = new THREE.BufferGeometry(),
  trP = new Float32Array(TR * 4 * 3),
  trD = new Float32Array(TR * 4 * 3),
  trI = new Float32Array(TR * 4 * 2);
{
  const ix = [];
  for (let e = 0; e < 2; e++) {
    for (let i = 0; i < TR; i++) {
      const a = (e * TR + i) * 2;
      for (const k of [0, 1]) {
        trI[(a + k) * 2] = i / (TR - 1);
        trI[(a + k) * 2 + 1] = k * 2 - 1;
      }
      if (i) ix.push(a, a - 2, a + 1, a + 1, a - 2, a - 1);
    }
  }
  trailG.setAttribute('position', new THREE.BufferAttribute(trP, 3).setUsage(THREE.DynamicDrawUsage));
  trailG.setAttribute('dir', new THREE.BufferAttribute(trD, 3).setUsage(THREE.DynamicDrawUsage));
  trailG.setAttribute('q', new THREE.BufferAttribute(trI, 2));
  trailG.setIndex(ix);
}
const trail = new THREE.Mesh(
  trailG,
  new THREE.ShaderMaterial({
    ...MIXB,
    side: THREE.DoubleSide,
    uniforms: { ...U, uA: { value: 0 } },
    vertexShader:
      `attribute vec3 dir; attribute vec2 q; varying vec2 vQ; uniform vec3 uCam; varying float vD; varying vec3 vV; void main(){ vQ=q; vec3 v=position-uCam; vD=length(v); vV=v/vD; vec3 s=normalize(cross(dir,v)); float w=mix(.0008,.030,pow(max(q.x,0.),1.5)); gl_Position=projectionMatrix*viewMatrix*vec4(position+s*w*q.y,1.); }`,
    fragmentShader:
      `${NOISE} uniform float uA,uTime; uniform vec3 uAmbA,uSunA,uSun; varying vec2 vQ; varying float vD; varying vec3 vV; void main(){ float x=vQ.x,e=1.-vQ.y*vQ.y; vec2 p=vec2(x*x*900.+uTime*.2,vQ.y*2.2); float n=fbm(p*vec2(.35,1.)+3.)*1.3; float a=smoothstep(.1,.9,e*(.5+n))*smoothstep(.05,.17,x)*pow(max(1.-x,0.),1.3)*uA*smoothstep(.004,.03,vD); float mu=dot(vV,uSun); float ph=.55+.35*vQ.y*0.+1.4*pow(max(mu,0.),10.); gl_FragColor=vec4(uSunA*.17*ph*(.75+.5*n)+uAmbA*.24+.012,a*.72); }`,
  }),
);
trail.frustumCulled = false;
trail.renderOrder = 6;
scene.add(trail);
const tAtS = (s) => {
  const k = kAtS(s);
  if (k <= 0) return 0;
  const d = ts.s[k] - ts.s[k - 1];
  return k - 1 + (d > 0 ? (s - ts.s[k - 1]) / d : 0);
};
function updateTrail(cur) {
  const a = smooth(8.2, 9.6, cur.y);
  trail.visible = a > .01;
  if (!trail.visible) return;
  trail.material.uniforms.uA.value = a;
  let i = 0;
  const h = cur.hdg * D2R;
  for (let e = 0; e < 2; e++) {
    for (let k = 0; k < TR; k++) {
      const back = .003 + 6 * (k / (TR - 1)) ** 1.9,
        s = cur.s - back / NM,
        p = F.posAt(s),
        q = F.posAt(s + .08),
        x = toX(p.lon) - O.x,
        z = toZ(p.lat) - O.z,
        dx = toX(q.lon) - O.x - x,
        dz = toZ(q.lat) - O.z - z,
        l = Math.hypot(dx, dz) || 1,
        o = (e ? 1 : -1) * .0059;
      const y = k < 8 ? cur.y - .0022 : lerp(cur.y, sample(Math.max(0, tAtS(s))).y, clamp((k - 8) / 12)) - .0022,
        near = clamp(1 - k / 14),
        px0 = -Math.sin(h) * back + Math.cos(h) * o,
        pz0 = Math.cos(h) * back + Math.sin(h) * o;
      const px = lerp(x - dz / l * o, px0, near), pz = lerp(z + dx / l * o, pz0, near);
      for (let v = 0; v < 2; v++, i += 3) {
        trP[i] = px;
        trP[i + 1] = y;
        trP[i + 2] = pz;
        trD[i] = dx / l;
        trD[i + 1] = 0;
        trD[i + 2] = dz / l;
      }
    }
  }
  trailG.attributes.position.needsUpdate = trailG.attributes.dir.needsUpdate = true;
}
const act = { gear: 1, flap: .5, sp: 0 };
let shake = 0;
function updatePlane(cur, now, dt, snap) {
  const q = CALM ? 0 : smooth(.3, 3, cur.y), w = now * .001, t = cur.t;
  O.set(cur.x, 0, cur.z);
  world.position.set(-O.x, 0, -O.z);
  world.updateMatrixWorld();
  U.uOrg.value.copy(O);
  plane.position.set(0, cur.y + q * .0005 * Math.sin(w * .9), 0);
  plane.rotation.set(
    (cur.pitch + q * .25 * Math.sin(w * .7)) * D2R,
    -cur.hdg * D2R,
    -(cur.bank * 1.12 + q * .6 * Math.sin(w * .53 + 1)) * D2R,
  );
  const kd = (k) => snap ? 1 : 1 - Math.exp(-dt * k),
    go = (k, v, r) => {
      act[k] = snap ? v : act[k] + clamp(v - act[k], -dt * r, dt * r);
    };
  go('gear', t < 57 || t > 5085 ? 1 : 0, .24);
  go('flap', t < 110 ? .42 : t > 5150 ? 1 : t > 5000 ? .55 : t > 4860 ? .25 : 0, .22);
  go('sp', cur.phase >= 8 && cur.gs > 26 ? 1 : 0, 2.6);
  for (const l of legs) {
    const k = 1 - act.gear, e = k * k * (3 - 2 * k);
    l.g.visible = act.gear > .03;
    if (l.x) l.g.rotation.z = -Math.sign(l.x) * e * 1.42;
    else l.g.rotation.x = e * 1.6;
  }
  legs.doors.forEach((d) => d.visible = act.gear > .03);
  for (const f of flaps) {
    const k = act.flap;
    f.g.position.set(f.p0.x, f.p0.y - .034 * f.ch * k, f.p0.z + .15 * f.ch * k * (f.ch < 5 ? 1.05 : .8));
    f.g.quaternion.setFromAxisAngle(f.ax, f.m * k * .62);
  }
  for (const f of slats) {
    const k = Math.min(1, act.flap * 1.7);
    f.g.position.set(f.p0.x, f.p0.y - .16 * k, f.p0.z - .2 * k);
    f.g.quaternion.setFromAxisAngle(f.ax, -f.m * k * .3);
  }
  for (const s of spoil) s.g.quaternion.setFromAxisAngle(s.ax, -s.m * act.sp * .84);
  const gnd = cur.phase === 0 || cur.phase >= 8;
  if (gnd) { for (const v of wheels) v.rotation.x -= cur.gs * .5144 / .585 * dt; }
  for (const f of fans) f.rotation.z += dt * 19;
  const n = U.uLamp.value ** 2;
  matBody.emissiveIntensity = 1.5 * smooth(.05, .6, n);
  matFin.emissiveIntensity = .42 * smooth(.1, .7, n);
  nav.material.uniforms.uI.value = .35 + .9 * n;
  strobe.material.uniforms.uI.value = (w % 1.25 < .06 || (w % 1.25 > .16 && w % 1.25 < .21)) ? .5 + n : 0;
  beacon.material.uniforms.uI.value = w % 1.1 < .13 ? .4 + .7 * n : 0;
  {
    const h = cur.hdg * D2R,
      x = camera.position.x,
      z = camera.position.z,
      f = (Math.sin(h) * x - Math.cos(h) * z) / (Math.hypot(x, z, camera.position.y - plane.position.y) || 1),
      k = (.3 + .7 * n) * smooth(3.2, 1.8, cur.y) * (cur.phase === 0 || cur.phase === 1 || cur.phase >= 5 ? 1 : 0) *
        smooth(-.05, .85, f);
    land.material.uniforms.uI.value = k;
    noseL.material.uniforms.uI.value = k * (act.gear > .9 ? 1 : 0);
    land.visible = noseL.visible = k > .01;
  }
}
