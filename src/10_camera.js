// ---------------------------------------------------------------------
//  카메라: 영화처럼(장면 23개) · 창가 자리 · 자유롭게
// ---------------------------------------------------------------------
const fly = { on: false, t: 0, play: false, mode: 'board', side: -1, ended: false, shot: 0 };
const dusk = () => skyNow.sunAlt > -5 && skyNow.sunAlt < 8, night = () => U.uNight.value > .5;
// 달이 뒤쪽 하늘에 떠 있으면 비행기와 달이 함께 보이는 자리로 간다
const moonShot = () => {
  const c = sample(2955);
  return skyNow.moonAlt > 2 && skyNow.moonAlt < 27 && skyNow.lit > .25 && skyNow.sunAlt < 4 &&
    Math.abs(n180(c.hdg + 180 - skyNow.moonAz)) < 78;
};
const glory = () => skyNow.sunAlt > 14 && skyNow.sunAlt < 48;
// 고른 여행지가 있으면 자막이 그곳을 말해 준다
const been = (n) => gift.places.includes(n);
const osakaLine = () => {
  const near = SPOTS.filter((s) => s[3] && been(s[0])).map((s) => s[0]), far = ['교토', '나라'].filter(been);
  if (near.length) {
    return `${near.slice(0, 3).join(', ')}${near.length > 3 ? '…' : '.'} 우리가 함께 다녀온 곳이 저기 보여요.`;
  }
  return far.length
    ? `오른쪽 창밖으로 오사카가 보여요. 그 너머에 ${josa(far.join(', '), '이', '가')} 있어요.`
    : '오른쪽 창밖으로 오사카가 보여요. 어디가 가장 기억에 남나요?';
};
// a~b: 비행 시각(초), r: 빠르기(배속), k: 처음과 끝 카메라, c: 자막
//   궤도  az 0 = 바로 뒤, + = 오른쪽 / el = 내려다보는 각 / d = 거리(m) / f = 화각 / up = 시선을 위로(m)
//   고정  st = 공항 번호, al·cr·h = 활주로 기준 위치(km), zw = 줌 렌즈로 담을 너비(km)      부착  p, l = 기체 기준 위치(m)      창가  w = −1 왼쪽, 1 오른쪽
const SHOTS = [
  {
    a: 2,
    b: 25,
    r: 2.1,
    k: [{ az: -152, el: 3.5, d: 58, f: 34 }, { az: -112, el: 5, d: 70, f: 36 }],
    c: [[3, () => `${nameOf() || '모두'}${nameOf() ? ',' : ''} 탑승 완료! 이제 집으로 가요.`]],
  },
  {
    a: 30,
    b: 56.5,
    r: 1.85,
    k: [{ st: 0, al: 2.06, cr: -.088, h: .0026, zw: .037 }, { st: 0, al: 2.06, cr: -.088, h: .0026, zw: .040 }],
    c: [[47.5, () => '날아올랐어요! 오사카야, 안녕. 또 올게.']],
  },
  { a: 64, b: 106, r: 3, k: [{ az: 64, el: 15, d: 88, f: 40 }, { az: 36, el: 6, d: 104, f: 42 }], c: [] },
  {
    a: 152,
    b: 218,
    r: 4.4,
    k: [{ az: -97, el: 6.4, d: 196, f: 20, up: 11 }, { az: -52, el: 8.2, d: 214, f: 21, up: 13 }],
    c: [[156, osakaLine]],
  },
  {
    a: 288,
    b: 350,
    r: 4,
    k: [{ az: -26, el: 34, d: 120, f: 42 }, { az: 10, el: 58, d: 150, f: 44 }],
    c: [[
      292,
      () =>
        `아래에 아카시 해협 대교가 있어요. ${
          been('고베') ? '오른쪽은 우리가 다녀온 고베예요.' : '길이가 3,911m나 되는 다리예요.'
        }`,
    ]],
  },
  {
    a: 452,
    b: 512,
    r: 3.6,
    k: [{ az: -70, el: 4, d: 80, f: 38 }, { az: -34, el: 20, d: 106, f: 42 }],
    c: [[
      456,
      () =>
        been('히메지성')
          ? '우리가 다녀온 히메지성이 저 아래 있어요. 백로성이라고도 불러요.'
          : '저 아래 어딘가에 새하얀 히메지성이 있어요. 백로성이라고도 불러요.',
    ]],
  },
  {
    a: 800,
    b: 852,
    r: 4,
    k: [{ w: -1, ex: 1.36, yaw: 64, pit: -8, f: 52 }, { w: -1, ex: 1.68, ez: .075, yaw: 68, pit: -10, f: 50 }],
    c: [[
      804,
      () =>
        dusk()
          ? '창문에 기대어 노을을 봐요.'
          : night()
          ? '창밖에 산골 마을 불빛이 드문드문 보여요.'
          : '창문에 기대어 산을 내려다봐요.',
    ]],
  },
  {
    a: 1062,
    b: 1150,
    r: 5.4,
    k: [{ az: -14, el: 17, d: 104, f: 42 }, { az: 4, el: 31, d: 128, f: 44 }],
    c: [[1068, () => '발아래는 다이센산. 높이 1,729m, 이 지역에서 가장 높은 산이에요.']],
  },
  {
    a: 1300,
    b: 1346,
    r: 3.4,
    k: [{ az: -146, el: -3, d: 62, f: 36 }, { az: -108, el: 3, d: 92, f: 42 }],
    c: [[1303, () => '지금 우리는 약 11,000m 높이에 있어요. 에베레스트산보다 2,000m나 더 높아요.']],
  },
  {
    a: 1560,
    b: 1650,
    r: 4.8,
    k: [{ az: 44, el: 5, d: 118, f: 42 }, { az: -34, el: 9, d: 108, f: 44 }],
    c: [[1572, () => '종이학들이 배웅하러 왔네요. 소원 하나 빌어 볼까요?']],
  },
  {
    a: 1800,
    b: 1848,
    r: 3.6,
    k: [{ p: [0, 4.9, 9.4], l: [0, 1.2, -22.5], f: 60 }, { p: [0, 4.9, 9.4], l: [0, 3.2, -26.5], f: 60 }],
    c: [[
      1803,
      () =>
        dusk()
          ? '서쪽으로 날아가면 해가 천천히 져요. 그래서 노을을 더 오래 볼 수 있어요.'
          : night()
          ? '구름 위에서는 별이 더 또렷하게 보여요.'
          : '구름 위는 언제나 맑은 하늘이에요.',
    ]],
  },
  {
    a: 2010,
    b: 2110,
    r: 6,
    photo: 1,
    k: [{ az: 14, el: 9, d: 122, f: 44 }, { az: -30, el: 11, d: 116, f: 44 }],
    c: [[
      2014,
      () => gift.photos.length ? '우리의 여행이 구름 위로 떠올라요.' : '오른쪽 바다 너머에는 울릉도와 독도가 있어요.',
    ]],
  },
  {
    a: 2640,
    b: 2688,
    r: 3.6,
    k: [{ az: 100, el: -2, d: 58, f: 36 }, { az: 66, el: 6, d: 92, f: 42 }],
    c: [[2643, () => '이제 우리나라 하늘이에요.']],
  },
  {
    a: 2925,
    b: 2985,
    r: 4.3,
    moon: 1,
    k: [{ az: 164, el: 7, d: 74, f: 40 }, { az: 196, el: 5, d: 88, f: 42 }],
    c: [[
      2929,
      () => moonShot() ? '뒤를 보세요. 달이 떠올라 우리를 따라오고 있어요.' : '일본은 이제 저 뒤로 멀어졌어요.',
    ]],
  },
  {
    a: 3185,
    b: 3276,
    r: 5.8,
    k: [{ az: -36, el: 24, d: 124, f: 44 }, { az: -10, el: 36, d: 142, f: 46 }],
    c: [[
      3191,
      () =>
        U.uNight.value > .25
          ? '아래는 이제 우리나라 땅이에요. 반짝이는 불빛, 보여요?'
          : '아래는 이제 우리나라 땅이에요.',
    ]],
  },
  {
    a: 3956,
    b: 4028,
    r: 5,
    k: [{ az: -92, el: 2, d: 70, f: 38 }, { az: -58, el: 9, d: 104, f: 42 }],
    c: [[
      3960,
      () =>
        night()
          ? '저 불빛 하나하나마다 누군가의 저녁이 있어요.'
          : '산도 마을도 장난감처럼 작아 보여요. 집이 가까워졌어요.',
    ], [
      4002,
      () => '귀가 먹먹하면 침을 꿀꺽 삼켜 보세요.',
    ]],
  },
  {
    a: 4440,
    b: 4498,
    r: 3.7,
    k: [{ w: 1, ex: 1.44, yaw: 72, pit: -13, f: 50 }, { w: 1, ex: 1.68, ez: .07, yaw: 71, pit: -18, f: 49 }],
    c: [[
      4445,
      () => glory() ? '구름 위를 보세요. 비행기 그림자 둘레에 동그란 무지개가 떴어요.' : '이제 구름 속으로 내려가요.',
    ]],
  },
  {
    a: 4512,
    b: 4622,
    r: 6.2,
    k: [{ az: 10, el: 5, d: 74, f: 42 }, { az: -12, el: 9, d: 104, f: 46 }],
    c: [[4590, () => '구름을 빠져나왔어요! 저기 우리나라 바다가 보여요.']],
  },
  {
    a: 4700,
    b: 4794,
    r: 5.6,
    k: [{ az: -58, el: 15, d: 118, f: 46 }, { az: -78, el: 20, d: 132, f: 46 }],
    c: [[4706, () => '오른쪽에 인천공항이 있네요. 그런데 왜 그냥 지나칠까요?']],
  },
  {
    a: 4972,
    b: 5078,
    r: 6.2,
    k: [{ az: -64, el: 16, d: 96, f: 44 }, { az: -20, el: 20, d: 122, f: 46 }],
    c: [[4979, () => '바람을 마주 보고 내리려고, 크게 한 바퀴 도는 거예요.']],
  },
  {
    a: 5178,
    b: 5264,
    r: 5.6,
    k: [{ az: 9, el: 10, d: 92, f: 42 }, { az: -5, el: 6, d: 80, f: 40 }],
    c: [[5184, () => night() ? '활주로 불빛이 보여요. 이제 거의 다 왔어요.' : '활주로가 보여요. 이제 거의 다 왔어요.']],
  },
  {
    a: 5316,
    b: 5359,
    r: 2.4,
    k: [{ st: 1, al: .62, cr: .088, h: .0026, zw: .037 }, { st: 1, al: .62, cr: .088, h: .0026, zw: .040 }],
    c: [[5345, () => '도착! 우리, 집에 왔어요.']],
  },
  {
    a: 5366,
    b: T_END,
    r: 2.4,
    k: [{ az: -118, el: 3, d: 64, f: 40 }, { az: -84, el: 3.4, d: 86, f: 44, up: 10 }],
    c: [],
  },
];
SHOTS.forEach((s, i) => {
  s.i = i;
});
const shotAt = (t) => {
  let i = 0;
  while (i < SHOTS.length - 1 && t >= SHOTS[i].b) i++;
  return SHOTS[i];
};
const FREE = [
  [0, 2.4],
  [45, 3],
  [105, 5],
  [300, 7],
  [500, 11],
  [1270, 13],
  [3900, 13],
  [4400, 10],
  [4660, 8],
  [5000, 7],
  [5180, 5.5],
  [5320, 3.4],
  [5345, 2.4],
  [5397, 2.4],
];
const photoRate = (s) => s.photo && photoSec ? (s.b - s.a) / photoSec : 0;
function rateAt(t) {
  if (fly.mode === 'film') {
    const s = SHOTS[fly.shot];
    return photoRate(s) || s.r;
  }
  return curve(FREE, t);
}
const orb = { az: 20, el: 10, d: 120 },
  look = { yaw: 0, pit: 0 },
  KEYS = ['az', 'el', 'd', 'f', 'up', 'al', 'cr', 'h', 'ex', 'ez', 'yaw', 'pit', 'zw'];
let boardK = 0, hSm = null, dipping = 0, wasWin = false;
const tmpA = V(), tmpB = V(), ZERO = V(), qA = new THREE.Quaternion(), eA = new THREE.Euler(0, 0, 0, 'YXZ');
const tall = () => {
  const p = innerWidth / innerHeight;
  return p < 1 ? 1 + .46 * clamp((1 - p) / .5) : 1;
}; // 세로 화면에서는 비행기가 잘리지 않게 뒤로 물러난다
function keyOf(s, t) {
  const [a, b] = s.k;
  let f = clamp((t - s.a) / (s.b - s.a));
  f = lerp(f, f * f * (3 - 2 * f), .6);
  const o = { w: a.w, st: a.st };
  for (const k of KEYS) if (a[k] !== undefined || b[k] !== undefined) o[k] = lerp(a[k] || 0, b[k] || 0, f);
  if (o.d) o.d *= tall();
  if (o.zw) o.zw *= Math.sqrt(tall());
  if (a.p) {
    o.p = a.p;
    o.l = a.l.map((v, i) => lerp(v, b.l[i], f));
  }
  if (s.moon && moonShot()) {
    Object.assign(o, {
      az: n360(sample(t).hdg - skyNow.moonAz) + lerp(13, -7, f),
      el: clamp(8.5 - skyNow.moonAlt, -16, 8),
    });
  }
  return o;
}
const fovOf = (f) => {
  const p = innerWidth / innerHeight;
  return p < 1 ? Math.min(76, f * (1.62 - .5 * p)) : f;
};
// 카메라 한 대를 자리에 놓는다. Or: 좌표의 원점(절대좌표)
function aim(cam, o, cur, q, y, hd, Or) {
  const px = cur.x - Or.x, pz = cur.z - Or.z;
  cam.up.set(0, 1, 0);
  let near = .012;
  if (o.w) {
    tmpA.set(o.w * (o.ex || 1.4), SEAT.y, SEAT.z - (o.ez || 0)).multiplyScalar(.001).applyQuaternion(q);
    cam.position.set(px, y, pz).add(tmpA);
    const yaw = o.w * o.yaw * D2R, p = o.pit * D2R;
    tmpB.set(Math.sin(yaw) * Math.cos(p), Math.sin(p), -Math.cos(yaw) * Math.cos(p)).applyQuaternion(q).add(
      cam.position,
    );
    cam.up.applyQuaternion(q);
    cam.lookAt(tmpB);
    near = .0014;
  } else if (o.p) {
    cam.position.set(...o.p).multiplyScalar(.001).applyQuaternion(q);
    tmpB.set(...o.l).multiplyScalar(.001).applyQuaternion(q);
    cam.position.x += px;
    cam.position.y += y;
    cam.position.z += pz;
    tmpB.x += px;
    tmpB.y += y;
    tmpB.z += pz;
    cam.up.applyQuaternion(q);
    cam.lookAt(tmpB);
    near = .0012;
  } else if (o.st !== undefined) {
    cam.position.copy(APS[o.st].at(o.al, o.cr, o.h)).sub(Or);
    cam.lookAt(px, y + .001, pz);
    near = .0025;
  } else {
    const h = hd * D2R,
      a = o.az * D2R,
      e = o.el * D2R,
      d = o.d * PSC * .001,
      x = Math.sin(a) * Math.cos(e) * d,
      z = Math.cos(a) * Math.cos(e) * d,
      cx = px + Math.cos(h) * x - Math.sin(h) * z,
      cz = pz + Math.sin(h) * x + Math.cos(h) * z;
    cam.position.set(cx, Math.max(y + Math.sin(e) * d, groundAt(cx + Or.x, cz + Or.z) + .0034), cz);
    cam.lookAt(px, y + (o.up || 0) * PSC * .001, pz);
    near = Math.max(.003, d * .09);
  }
  const f = fovOf(
    o.zw ? clamp(2 * Math.atan(o.zw * PSC / cam.position.distanceTo(tmpA.set(px, y, pz))) * R2D, 7, 46) : o.f || 44,
  );
  if (cam.fov !== f || cam.near !== near) {
    cam.fov = f;
    cam.near = near;
    cam.updateProjectionMatrix();
  }
}
const nextCams = [0, 1, 2].map(() => new THREE.PerspectiveCamera(45, 1, .012, 1600)), NOW = {};
function upcoming(cur) { // 곧 보일 화면들의 카메라: 다음 장면의 처음과 끝, 또는 몇 초 뒤의 지금 자리
  const set = (c, o, t) => {
    const s = sample(t);
    eA.set(s.pitch * D2R, -s.hdg * D2R, -s.bank * 1.12 * D2R);
    c.aspect = camera.aspect;
    c.userData.st = o.st !== undefined;
    c.updateProjectionMatrix();
    aim(c, o, s, qA.setFromEuler(eA), s.y, s.hdg, ZERO);
    return c;
  };
  if (!fly.on) return [set(nextCams[0], keyOf(SHOTS[0], 2), 2), set(nextCams[1], keyOf(SHOTS[1], 40), 40)];
  if (fly.ended) return [];
  const r = rateAt(cur.t), L = [];
  if (fly.play) {
    L.push(set(nextCams[0], fly.mode === 'film' ? keyOf(SHOTS[fly.shot], cur.t + r * 3) : NOW, cur.t + r * 3));
  }
  if (fly.mode === 'film' && fly.shot < SHOTS.length - 1) {
    const n = SHOTS[fly.shot + 1];
    L.push(set(nextCams[1], keyOf(n, n.a), n.a), set(nextCams[2], keyOf(n, (n.a + n.b) / 2), (n.a + n.b) / 2));
    nextCams[2].userData.k = .72;
  }
  return L;
}
function updateCamera(cur, now, dt, snap) {
  if (hSm === null || snap) hSm = cur.hdg;
  hSm = n360(hSm + n180(cur.hdg - hSm) * (1 - Math.exp(-dt * 2.6)));
  let o;
  const w = now * .001;
  if (fly.mode === 'board') {
    const k = skyNow.sunAlt > 0 && Math.sin((skyNow.sunAz - cur.hdg) * D2R) > .1 ? 1 : -1;
    if (k !== boardK) {
      if (boardK) dissolve(.8);
      boardK = k;
    }
  } // 탑승 화면은 햇빛이 비치는 쪽에서 본다
  if (fly.mode === 'board') {
    o = {
      az: boardK * (136 + (CALM ? 0 : 14 * Math.sin(w * .09))),
      el: 5.5 + (CALM ? 0 : 2 * Math.sin(w * .15)),
      d: innerWidth < 760 ? 70 : 57,
      f: 38,
    };
  } else if (fly.ended && fly.mode === 'film') {
    const k = smooth(.5, 8.5, endT);
    o = {
      az: lerp(-84, -95, k),
      el: lerp(3.4, 1.9, k),
      d: lerp(86, 104, k) * tall(),
      f: lerp(44, 46, k),
      up: lerp(10, 21, k) * tall(),
    };
  } else if (fly.mode === 'free') {
    o = { ...orb, f: fly.ended ? 58 : 44, up: fly.ended ? 6 + 2.4 * Math.max(0, 22 - orb.el) : 0 };
  } else if (fly.mode === 'window') {
    o = { w: fly.side, ex: 1.56, yaw: 62 + look.yaw * fly.side, pit: -6 + look.pit, f: 52 };
  } else {
    o = keyOf(SHOTS[fly.shot], cur.t);
    if (o.az !== undefined) Object.assign(orb, { az: n180(o.az), el: o.el, d: o.d });
  }
  for (const k in NOW) delete NOW[k];
  Object.assign(NOW, o);
  aim(camera, o, cur, plane.quaternion, plane.position.y, hSm, O);
  // 손에 든 카메라처럼 아주 조금 흔들린다. 활주로를 달릴 때와 닿을 때는 더
  if (!CALM && !o.w) {
    const g = cur.phase === 0 ? clamp(cur.gs / 140) : cur.phase === 8 ? clamp(cur.gs / 120) * .9 : 0;
    shake = Math.max(shake * Math.exp(-dt * 2.4), 0);
    const a =
      (.00035 + (o.st !== undefined ? .0006 : 0) + (o.p ? .0006 : 0) + .0011 * g * (o.st !== undefined ? .35 : 1) +
        shake * .006) * camera.fov / 42;
    camera.rotateX(
      a * (Math.sin(w * 7.3) * .5 + Math.sin(w * 17.1 + 1) * .3 * (g + shake * 2) + Math.sin(w * 1.3) * .8),
    );
    camera.rotateY(a * (Math.sin(w * 6.1 + 2) * .4 + Math.sin(w * 1.1) * .8));
  }
  const win = !!o.w;
  if (win !== wasWin) wasWin = win;
  camera.updateMatrixWorld();
  camAbs.copy(camera.position).add(O);
  U.uCam.value.copy(camera.position);
  U.uPx.value = (hdr ? hdr.height : 1000) / (2 * Math.tan(camera.fov * D2R / 2));
  camera.getWorldDirection(fwd);
}
// 끌어서 둘러보기, 확대와 축소
let drag = null;
const pinch = new Map();
canvas.addEventListener('pointerdown', (e) => {
  if (fly.mode === 'board') return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  pinch.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const before = [...pinch.values()];
  if (pinch.has(e.pointerId)) pinch.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch.size === 2) {
    const af = [...pinch.values()], D = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
    zoom(D(before) / Math.max(1, D(af)));
    return;
  }
  if (e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && Math.hypot(dx, dy) < 5) return;
  drag.on = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (wasWin) {
    if (fly.mode === 'film') {
      fly.side = NOW.w || fly.side;
      setCam('window', 1);
    }
    look.yaw = clamp(look.yaw - dx * .08, -48, 48);
    look.pit = clamp(look.pit + dy * .08, -34, 28);
    return;
  }
  if (fly.mode === 'film') setCam('free');
  orb.az = n180(orb.az - dx * .28);
  orb.el = clamp(orb.el + dy * .22, -28, 82);
});
const drop = (e) => {
  pinch.delete(e.pointerId);
  if (!pinch.size) {
    drag = null;
    canvas.classList.remove('drag');
  }
};
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);
function zoom(k) {
  if (wasWin || fly.mode === 'board') return;
  if (fly.mode === 'film') setCam('free');
  orb.d = clamp(orb.d * k, 38, 900);
}
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom(Math.exp(clamp(e.deltaY, -80, 80) * .0022));
}, { passive: false });
function setCam(m, quiet) {
  if (m === fly.mode) return;
  const from = NOW;
  if (
    !quiet && (m === 'window' || fly.mode === 'window' || wasWin || m === 'film' || from.st !== undefined || from.p)
  ) dissolve(.6);
  if (m === 'window') look.yaw = look.pit = 0;
  if (m === 'free' && (from.st !== undefined || from.p || from.w)) Object.assign(orb, { az: -40, el: 10, d: 110 });
  fly.mode = m;
  if (m === 'film' && !fly.ended) enterFilm(fly.t);
  document.querySelectorAll('#cams button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cam === m));
  $('side').hidden = m !== 'window';
}
function enterFilm(t) {
  const s = shotAt(t);
  fly.shot = s.i;
  if (t < s.a) {
    fly.t = s.a;
    jump = true;
  }
}
let photoClock = -1; // 사진 장면이 시작된 뒤 흐른 시간
function advance(dt) { // 시간을 흘려보내고, 장면이 끝나면 다음 장면으로 건너뛴다
  const p = fly.t, s = SHOTS[fly.shot];
  fly.t = Math.min(T_END, fly.t + dt * rateAt(fly.t));
  if (fly.mode === 'film' && fly.t >= s.b && s.i < SHOTS.length - 1) {
    const n = SHOTS[s.i + 1];
    fly.shot = n.i;
    dissolve(n.i === 1 || n.i === 21 ? .5 : .95);
    fly.t = n.a;
    jump = true;
  }
  const q = fly.t;
  if (p < 5341 && q >= 5341) {
    sound.thump();
    shake = 1;
  }
  if (p < 3950 && q >= 3950) sound.chime();
  if (q >= T_END && !fly.ended) finish();
}
