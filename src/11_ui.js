// ---------------------------------------------------------------------
//  이야기 자막과 지명
// ---------------------------------------------------------------------
const STORY = SHOTS.flatMap((s) => s.c.map(([t, f]) => [t, f, s.i])).sort((a, b) => a[0] - b[0]);
const capP = $('cap').firstElementChild;
let capI = -1, capT = 0, capId = 0;
const passed = (t) => {
  let i = -1;
  while (i + 1 < STORY.length && STORY[i + 1][0] <= t) i++;
  return i;
};
function updateStory(dt) {
  const i = passed(fly.t);
  if (i !== capI) {
    const late = i >= 0 && fly.t - STORY[i][0] > 60, id = ++capId, was = capT > 0;
    capI = i;
    $('cap').classList.remove('on');
    if (i >= 0 && !late && fly.play) {
      capT = 6.2;
      setTimeout(() => {
        if (capId === id) {
          capP.textContent = STORY[i][1]();
          $('cap').classList.add('on');
        }
      }, was ? 700 : 120);
    } else capT = 0;
  }
  if (capT > 0 && fly.play && (capT -= dt) <= 0) $('cap').classList.remove('on');
}
const PLACES = [
  ['오사카', 34.70, 135.50, 90],
  ['아와지섬', 34.38, 134.86, 60],
  ['오카야마', 34.66, 133.93, 95],
  ['돗토리', 35.50, 134.235, 90],
  ['다이센산', 35.371, 133.546, 90],
  ['마쓰에', 35.468, 133.05, 80],
  ['오키 제도', 36.21, 133.2, 130],
  ['울릉도', 37.505, 130.86, 230],
  ['독도', 37.243, 131.868, 230],
  ['포항', 36.032, 129.365, 110],
  ['경주', 35.856, 129.225, 90],
  ['부산', 35.18, 129.075, 150],
  ['대구', 35.871, 128.601, 100],
  ['안동', 36.568, 128.73, 90],
  ['충주', 36.991, 127.926, 80],
  ['대전', 36.35, 127.385, 100],
  ['수원', 37.263, 127.01, 60],
  ['서울', 37.556, 126.985, 90],
  ['인천공항', 37.463, 126.44, 45],
  ['강화도', 37.735, 126.45, 45],
  ...SPOTS.map(([n, la, lo, city]) => [n, la, lo, city ? 58 : 95, 1]),
]
  .map(([n, la, lo, r, spot]) => {
    const e = document.createElement('div');
    e.className = 'lb';
    const b = document.createElement('b'), i = document.createElement('i');
    b.textContent = n;
    e.append(b, i);
    $('labels').append(e);
    return { n, e, i, r, spot, x: toX(lo), z: toZ(la), o: 0, up: 0, w: 0 };
  });
let ORDER = PLACES;
function goldPlaces() {
  for (const p of PLACES) {
    p.gold = p.spot && been(p.n);
    p.e.classList.toggle('gold', !!p.gold);
    p.w = 0;
  }
  ORDER = [...PLACES.filter((p) => p.gold), ...PLACES.filter((p) => !p.gold)];
} // 다녀온 곳을 먼저 놓고, 남은 자리에 다른 이름을 놓는다
function updateLabels(dt) {
  const on = fly.on && !fly.ended && plane.position.y > 1.2,
    W = innerWidth,
    H = innerHeight,
    used = [],
    pic = photoClock >= 0 && gift.photos.length;
  for (const p of ORDER) {
    const d = Math.hypot(p.x - camAbs.x, p.z - camAbs.z), far = p.gold ? 110 : p.r;
    let k = 0;
    if (on && !pic && holdT <= 0 && d < far && d > 2.5) {
      vv.set(p.x - O.x, groundAt(p.x, p.z) - d * d / (2 * EARTH), p.z - O.z);
      const vis = vv.clone().sub(camera.position).dot(fwd) > 0;
      vv.project(camera);
      const x = (vv.x + 1) / 2 * W, y = (1 - vv.y) / 2 * H;
      if (vis && x > 50 && x < W - 50 && y > 120 && y < H - 190 && !wasWin) {
        const w = p.w || (p.w = p.e.offsetWidth),
          hit = (u) =>
            used.some((q) =>
              p.spot && q[3]
                ? Math.abs(q[0] - x) < (q[2] + w) / 2 + 9 && Math.abs(q[1] - y + u * 27) < 25
                : Math.abs(q[0] - x) < 96 && Math.abs(q[1] - y + u * 27) < 44
            );
        let u = p.up;
        if (y - u * 27 < 150 || hit(u)) {
          u = 0;
          while (u < (p.spot ? 6 : 1) && hit(u)) u++;
          if (u === (p.spot ? 6 : 1) || y - u * 27 < 150) u = -1;
        }
        if (u >= 0) {
          k = smooth(far, far * .8, d);
          used.push([x, y - u * 27, w, p.spot]);
          if (u !== p.up) {
            p.up = u;
            p.i.style.height = `${30 + u * 27}px`;
          }
          p.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
        }
      }
    }
    const o = p.o + (k - p.o) * Math.min(1, dt * 4);
    if (Math.abs(o - p.o) > .002 || o > 0) {
      p.o = o < .01 && !k ? 0 : o;
      p.e.style.opacity = p.o.toFixed(2);
    }
  }
}
// ---------------------------------------------------------------------
//  계기와 고도 그림
// ---------------------------------------------------------------------
const WIND = [
  '북쪽',
  '북북동',
  '북동쪽',
  '동북동',
  '동쪽',
  '동남동',
  '남동쪽',
  '남남동',
  '남쪽',
  '남남서',
  '남서쪽',
  '서남서',
  '서쪽',
  '서북서',
  '북서쪽',
  '북북서',
];
const PHASE = [
  '이륙 활주',
  '올라가는 중',
  '올라가는 중',
  '순항 중',
  '내려가는 중',
  '공항 옆을 지나는 중',
  '크게 도는 중',
  '착륙하러 가는 중',
  '착륙',
  '도착',
];
const ICO = {
  play: '<svg viewBox="0 0 20 20"><path d="M6 3.5v13L16.5 10z"/></svg>',
  pause: '<svg viewBox="0 0 20 20"><path d="M5 3.5h3.4v13H5zM11.6 3.5H15v13h-3.4z"/></svg>',
};
const prof = $('prof');
let profW = 0, mark, donePath;
function drawProfile() {
  const W = profW = prof.clientWidth, H = 78, y = (a) => 54 - a / 36000 * 44, x = (s) => s / F.path.total * W;
  let d = `M0 ${y(0)}`;
  for (let k = 0; k < N; k += 12) d += `L${x(ts.s[k]).toFixed(1)} ${y(ts.alt[k]).toFixed(1)}`;
  d += `L${W} ${y(0)}`;
  prof.innerHTML =
    `<svg viewBox="0 0 ${W} ${H}"><defs><clipPath id="cp"><rect id="cr" x="-4" y="-10" width="0" height="100"/></clipPath></defs><path d="${d}Z" fill="#0e1632" fill-opacity=".34"/><path d="${d}" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.6"/><path d="${d}" fill="none" stroke="#ffd28a" stroke-width="2.6" clip-path="url(#cp)"/><g id="mk"><circle r="13" fill="#0e1632" fill-opacity=".6"/><path d="M11 0C11-1.6 7-1.9 4.5-1.9L-1.5-9H-4L-1-1.9H-6L-8-4.4H-9.6L-8.4 0-9.6 4.4H-8L-6 1.9H-1L-4 9H-1.5L4.5 1.9C7 1.9 11 1.6 11 0Z" fill="#fff"/></g></svg><div class="names"></div>`;
  mark = $('mk');
  donePath = $('cr');
  const nm = prof.querySelector('.names');
  for (
    const [t, s] of [['오사카', 0], ['요나고', wpS[IDX.MIHO]], ['동해', 205], ['포항', wpS[IDX.POHANG]], [
      '인천',
      F.path.total,
    ]]
  ) {
    const e = document.createElement('span');
    e.textContent = t;
    e.style.left = (s / F.path.total * 100) + '%';
    nm.append(e);
  }
}
const cache = {},
  put = (id, v) => {
    if (cache[id] !== v) {
      cache[id] = v;
      $(id).textContent = v;
    }
  };
function updateHud(cur) {
  const m = Math.max(0, cur.alt - 24) * .3048;
  put('dAlt', `${fmt(m < 100 ? m : Math.round(m / 10) * 10)} m`);
  put('dFt', `${fmt(Math.round(cur.alt / 100) * 100)} ft`);
  put('dDir', WIND[Math.round(cur.hdg / 22.5) % 16]);
  put('dDeg', `${Math.round(cur.hdg) % 360}°`);
  $('arrow').style.transform = `rotate(${cur.hdg.toFixed(1)}deg)`;
  put('dSpd', `${fmt(cur.gs * NM)} km/h`);
  put('dPh', PHASE[cur.phase]);
  const l = Math.round((T_END - cur.t) / 60);
  put('left', l > 0 ? `실제로는 ${l}분 남음` : '도착');
  const x = cur.s / F.path.total * profW, y = 54 - cur.alt / 36000 * 44, sl = Math.atan2(-cur.vs, 9000) * R2D;
  mark.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${sl.toFixed(1)})`);
  donePath.setAttribute('width', (x + 4).toFixed(1));
  prof.setAttribute('aria-valuenow', Math.round(cur.s / F.path.total * 100));
  prof.setAttribute('aria-valuetext', `${cache.dAlt}, ${cache.dDir}`);
}
let jump = true;
function seek(t) {
  fly.t = clamp(t, 0, T_END);
  jump = true;
  if (fly.t < T_END - 1) {
    fly.ended = endShown = false;
    hideEnd();
    skyShift = endT = 0;
    duskS = null;
    nightT = 0;
    letterAt = 24;
  }
  if (fly.mode === 'film') enterFilm(fly.t);
  capI = passed(fly.t - 8);
  capT = 0;
  $('cap').classList.remove('on');
  cReset = 3;
  post.cut = true;
}
let sk = false;
const skAt = (e) => {
  const r = prof.getBoundingClientRect();
  seek(tAtS(clamp((e.clientX - r.left) / r.width) * F.path.total));
};
prof.addEventListener('pointerdown', (e) => {
  sk = true;
  prof.setPointerCapture(e.pointerId);
  skAt(e);
});
prof.addEventListener('pointermove', (e) => sk && skAt(e));
prof.addEventListener('pointerup', () => sk = false);
prof.addEventListener('pointercancel', () => sk = false);
prof.addEventListener('keydown', (e) => {
  const k = { ArrowRight: 60, ArrowLeft: -60 }[e.key];
  if (k) {
    e.preventDefault();
    e.stopPropagation();
    hop(Math.sign(k));
  }
});
function setPlay(p) {
  if (p && fly.t >= T_END) {
    dissolve(1);
    if (fly.mode === 'free' || fly.mode === 'window') seek(0);
    else seek(SHOTS[0].a);
    capI = -1;
  }
  fly.play = p;
  $('play').innerHTML = p ? ICO.pause : ICO.play;
  $('play').setAttribute('aria-label', p ? '잠깐 멈추기' : '이어서 날기');
  sound.duck(!p);
}
$('play').onclick = () => setPlay(!fly.play);
$('cams').onclick = (e) => {
  const m = e.target.dataset.cam;
  if (m) {
    if (m === 'window' && NOW.w) fly.side = NOW.w;
    if (m === 'film' && fly.ended && fly.mode !== 'film') {
      endShown = false;
      letterAt = Math.max(24, endT + 4);
    }
    setCam(m);
  }
}; // 밤하늘을 보다가 '영화처럼'을 누르면 편지가 다시 나온다
$('side').onclick = () => {
  dissolve(.6);
  fly.side *= -1;
  look.yaw = look.pit = 0;
};
function hop(d) {
  if (fly.mode !== 'film') return seek(fly.t + d * 60);
  const s = SHOTS[fly.shot],
    n = d < 0 && fly.t - s.a > (s.b - s.a) * .25 ? s : SHOTS[clamp(s.i + d, 0, SHOTS.length - 1)];
  dissolve(.5);
  seek(n.a);
}
let idleT = 0;
const wake = () => {
  document.body.classList.remove('idle');
  clearTimeout(idleT);
  idleT = setTimeout(
    () => fly.on && fly.play && !document.querySelector('#fly :focus-visible') && document.body.classList.add('idle'),
    5200,
  );
};
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake);
addEventListener('keydown', (e) => {
  if (!fly.on || fly.ended || /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
  if (e.code === 'Space') {
    e.preventDefault();
    setPlay(!fly.play);
  } else if (e.key === 'ArrowRight') hop(1);
  else if (e.key === 'ArrowLeft') hop(-1);
});

// ---------------------------------------------------------------------
//  소리: 직접 만든 오르골 왈츠 + 엔진 바람 소리 (WebAudio)
// ---------------------------------------------------------------------
const sound = (() => {
  let ac, master, mus, eng, engF, wet, on = true, next = 0, step = 0, timer = 0, duckG;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const CH = [
    [50, 57, 62, 66],
    [47, 54, 59, 62],
    [43, 50, 55, 59],
    [45, 52, 57, 61],
    [50, 57, 62, 66],
    [42, 49, 54, 57],
    [43, 50, 55, 59],
    [45, 52, 57, 61],
    [47, 54, 59, 62],
    [42, 49, 54, 57],
    [43, 50, 55, 62],
    [50, 57, 62, 66],
    [40, 47, 52, 55],
    [45, 52, 57, 61],
    [50, 57, 62, 66],
    [50, 57, 62, 66],
  ];
  const ME = [
      [78, 0, 81],
      [86, 85, 83],
      [83, 0, 79],
      [81, 0, 76],
      [78, 0, 74],
      [81, 0, 85],
      [83, 81, 79],
      [76, 0, 0],
      [78, 0, 83],
      [85, 0, 81],
      [83, 0, 86],
      [81, 0, 78],
      [79, 78, 76],
      [81, 0, 73],
      [74, 0, 0],
      [0, 0, 0],
    ],
    B = 60 / 88;
  const tone = (f, t, d, v, type = 'sine', out = mus) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + .05);
  };
  const bell = (m, t, v) => {
    const f = hz(m);
    tone(f, t, 2.6, v);
    tone(f * 2.004, t, 1.2, v * .32);
    tone(f * 5.41, t, .28, v * .12);
  };
  const pad = (c, t) => {
    for (const m of c.slice(1)) {
      const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter();
      o.type = 'triangle';
      o.frequency.value = hz(m) * (1 + (Math.random() - .5) * .003);
      l.type = 'lowpass';
      l.frequency.value = 900;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(.022, t + .9);
      g.gain.linearRampToValueAtTime(0, t + B * 3 + 1.1);
      o.connect(l).connect(g).connect(mus);
      o.start(t);
      o.stop(t + B * 3 + 1.2);
    }
  };
  function plan() {
    while (next < ac.currentTime + .4) {
      const bar = Math.floor(step / 3) % 16, bt = step % 3, rep = Math.floor(step / 48) % 2;
      if (!bt) {
        pad(CH[bar], next);
        tone(hz(CH[bar][0]), next, 1.9, .06);
      } else tone(hz(CH[bar][bt + 1]), next, 1.1, .028, 'triangle');
      const m = ME[bar][bt];
      if (m) bell(m, next + Math.random() * .012, .085);
      if (rep && bt === 2 && m === 0) bell(CH[bar][3] + 24, next, .03);
      step++;
      next += B;
    }
  }
  return {
    start() {
      if (ac) {
        ac.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = on ? .9 : 0;
      const cp = ac.createDynamicsCompressor();
      master.connect(cp).connect(ac.destination);
      duckG = ac.createGain();
      duckG.connect(master);
      mus = ac.createGain();
      mus.gain.value = .9;
      mus.connect(duckG);
      wet = ac.createConvolver();
      const n = ac.sampleRate * 3, ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2;
      }
      wet.buffer = ir;
      const wg = ac.createGain();
      wg.gain.value = .34;
      mus.connect(wet).connect(wg).connect(duckG);
      const k = ac.sampleRate * 4, nb = ac.createBuffer(1, k, ac.sampleRate), d = nb.getChannelData(0);
      let l = 0;
      for (let i = 0; i < k; i++) {
        l = (l + .02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = l * 3.2;
      }
      for (let i = 0; i < 4000; i++) d[i] = lerp(d[k - 4000 + i], d[i], i / 4000);
      const s = ac.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      s.loopEnd = (k - 4000) / ac.sampleRate;
      engF = ac.createBiquadFilter();
      engF.type = 'lowpass';
      engF.frequency.value = 400;
      eng = ac.createGain();
      eng.gain.value = 0;
      s.connect(engF).connect(eng).connect(duckG);
      s.start();
      next = ac.currentTime + 1.6;
      timer = setInterval(
        () =>
          ac.state === 'running' && !document.hidden && (next < ac.currentTime && (next = ac.currentTime + .1), plan()),
        120,
      );
      this.chime();
    },
    chime() {
      if (!ac) return;
      const t = ac.currentTime + .1;
      tone(hz(76), t, 1.8, .11);
      tone(hz(72), t + .55, 2.2, .11);
    },
    thump() {
      if (!ac) return;
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(95, t);
      o.frequency.exponentialRampToValueAtTime(34, t + .3);
      g.gain.setValueAtTime(.4, t);
      g.gain.exponentialRampToValueAtTime(.001, t + .5);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + .6);
    },
    engine(cur, win) {
      if (!ac) return;
      const p = cur.phase,
        v = p === 0
          ? .12 + .3 * clamp(cur.t / 14)
          : p === 1
          ? .34
          : p === 2
          ? .24
          : p === 8
          ? .3 * clamp(cur.gs / 120)
          : p === 9
          ? .03
          : .15;
      eng.gain.setTargetAtTime(v * (win ? .75 : 1) * (fly.play || p === 9 ? 1 : .4), ac.currentTime, .4);
      engF.frequency.setTargetAtTime(win ? 230 : 320 + cur.gs * .7, ac.currentTime, .4);
    },
    duck(d) {
      if (ac) duckG.gain.setTargetAtTime(d ? .35 : 1, ac.currentTime, .3);
    },
    toggle() {
      on = !on;
      if (ac) master.gain.setTargetAtTime(on ? .9 : 0, ac.currentTime, .1);
      return on;
    },
    get ctx() {
      return ac;
    },
  };
})();
$('snd').onclick = () => {
  const on = sound.toggle();
  $('snd').setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
  $('snd').firstElementChild.style.opacity = on ? 1 : .4;
};
let wantShot = false;
$('shot').onclick = () => {
  wantShot = true;
};
const save = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

// ---------------------------------------------------------------------
//  탑승권 · 편지 · 선물 파일
// ---------------------------------------------------------------------
const FIELDS = ['name', 'date', 'time', 'letter', 'from'];
// 하늘 글씨와 기체 글씨에 쓰는 글꼴을 미리 받아서 다시 그린다
const inkFonts = () =>
  document.fonts?.load('700 40px "Gowun Batang"', shipOf() + starsOf() + '오사카→인천높이빠르기도착까지분곧').then(
    () => {
      paintLivery();
      if (fly.on) buildName();
    },
  ).catch(() => {});
function hints() {
  const d = dayOf(), t = timeOf();
  $('when').textContent = gift.date && gift.time
    ? '그날 그 시각의 진짜 해와 달이 하늘에 떠요.'
    : `그날 그 시각의 진짜 해와 달이 하늘에 떠요. 비워 두면 ${gift.date ? '' : '오늘 '}${+t.slice(0, 2)}시 ${
      +t.slice(3) ? `${+t.slice(3)}분 ` : ''
    }비행이에요.`;
}
for (const k of FIELDS) {
  $(k).addEventListener('input', () => {
    gift[k] = $(k).value;
    saveText();
    if (k === 'name') {
      paintLivery();
      inkFonts();
    }
    if (k === 'date' || k === 'time') {
      hints();
      season();
      paintLivery();
      jump = true;
    }
  });
}
function fillForm() {
  for (const k of FIELDS) $(k).value = gift[k];
  for (const b of $('spots').children) b.setAttribute('aria-pressed', been(b.textContent));
  goldPlaces();
  hints();
  showPhotos();
}
$('letter').placeholder = LETTER;
for (const [n] of SPOTS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = n;
  b.onclick = () => {
    gift.places = been(n)
      ? gift.places.filter((p) => p !== n)
      : SPOTS.map((s) => s[0]).filter((p) => p === n || been(p));
    b.setAttribute('aria-pressed', been(n));
    goldPlaces();
    saveText();
  };
  $('spots').append(b);
}
function season() {
  const m = +dayOf().slice(5, 7);
  U.uSnow.value = [.62, .7, 1.05, 1.7, 9, 9, 9, 9, 9, 9, 1.7, .85][m - 1] ?? 9;
  U.uWin.value = [1, 1, .9, .45, 0, 0, 0, 0, 0, .25, .7, 1][m - 1] ?? 0;
}
function showPhotos() {
  const box = $('photos');
  box.querySelectorAll('.ph').forEach((e) => e.remove());
  gift.photos.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ph';
    b.style.backgroundImage = `url(${p})`;
    b.setAttribute('aria-label', `사진 ${i + 1} 빼기`);
    b.onclick = () => {
      gift.photos.splice(i, 1);
      showPhotos();
      savePhotos();
    };
    box.insertBefore(b, box.lastElementChild);
  });
}
$('file').onchange = async (e) => {
  let bad = 0;
  for (const f of [...e.target.files]) {
    if (gift.photos.length >= 16) {
      say('사진은 16장까지 넣을 수 있어요.');
      break;
    }
    try {
      const b = await createImageBitmap(f, { imageOrientation: 'from-image' }),
        k = Math.min(1, 1200 / Math.max(b.width, b.height)),
        c = canv(Math.round(b.width * k), Math.round(b.height * k));
      c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
      b.close();
      gift.photos.push(c.toDataURL('image/jpeg', .84));
    } catch {
      bad++;
    }
  }
  if (bad) say(`사진 ${bad}장은 열 수 없었어요. JPG나 PNG로 바꿔서 넣어 주세요.`);
  e.target.value = '';
  showPhotos();
  savePhotos();
};
function exportGift() {
  if (!HOME) {
    say('웹 주소로 열었을 때만 선물 파일을 만들 수 있어요.');
    return;
  }
  const json = JSON.stringify({ ...gift, home: HOME }).replace(/</g, '\\u003c'),
    html = SOURCE.replace(
      /(<script type="application\/json" id="gift-data">)[\s\S]*?(<\/script>)/,
      (m, a, b) => a + json + b,
    );
  save(new Blob([html], { type: 'text/html' }), `${titleOf()}.html`);
  say('선물 파일을 저장했어요. 받은 사람이 컴퓨터에서 열면 이름과 사진, 편지가 그대로 나와요.');
}
$('gift').onclick = $('gift2').onclick = exportGift;
$('wipe').onclick = async () => {
  if (!confirm('이 기기에 저장된 이름, 여행지, 사진, 편지를 모두 지울까요?')) return;
  Object.assign(gift, empty());
  try {
    localStorage.removeItem(KEY);
  } catch { /* 저장소 사용 불가 */ }
  await savePhotos();
  fillForm();
  season();
  paintLivery();
  jump = true;
  say('모두 지웠어요.');
};
if (embedded) { // 선물 파일을 받은 사람에게는 담긴 내용만 보여 준다
  document.querySelectorAll('.edit').forEach((e) => e.hidden = true);
  $('gift2').hidden = true;
  document.querySelectorAll('.how').forEach((e) => e.hidden = true); // 선물 파일은 혼자 다니므로, 옆에 있어야 열리는 설명 페이지로 가는 길을 뺀다
  $('name').readOnly = true;
  $('name').closest('label').hidden = !nameOf();
  const [y, m, d] = gift.date.split('-').map(Number);
  $('told').textContent = [
    gift.date && `${y}년 ${m}월 ${d}일${gift.time ? ` ${gift.time} 출발` : ''}`,
    gift.from.trim() && `${gift.from.trim()} 드림`,
  ].filter(Boolean).join(' · ');
  $('told').hidden = !$('told').textContent;
} else if (gift.date || gift.places.length || gift.letter || gift.from) $('more').open = true;
$('wifi').hidden = !TOUCH; // 휴대폰에서는 데이터를 얼마나 쓰는지 미리 알린다
if (/KAKAOTALK/i.test(navigator.userAgent)) {
  $('inapp').hidden = false;
  $('inapp').querySelector('a').href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
}
$('form').onsubmit = (e) => {
  e.preventDefault();
  board();
};
async function board() {
  sound.start();
  season();
  paintLivery();
  buildPhotos();
  buildName();
  goldPlaces();
  inkFonts();
  $('board').classList.add('off');
  document.activeElement?.blur();
  dissolve(1.1);
  setTimeout(() => {
    $('board').hidden = true;
  }, 700);
  $('fly').hidden = false;
  drawProfile();
  fly.on = true;
  fly.mode = 'film';
  fly.ended = endShown = false;
  seek(SHOTS[0].a);
  capI = -1;
  setPlay(true);
  wake();
  document.querySelectorAll('#cams button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cam === 'film'));
  $('side').hidden = true;
  camera.clearViewOffset();
}
let endShown = false, letterAt = 24;
function hideEnd() {
  if (!$('end').hidden) {
    $('end').classList.remove('on');
    $('end').hidden = true;
  }
  $('fly').style.visibility = '';
}
function finish() {
  fly.ended = true;
  setPlay(false);
  sound.duck(false);
}
function showEnd() {
  endShown = true;
  $('eTo').textContent = nameOf() ? `${nameOf()}에게` : '오사카에 함께 다녀온 우리에게';
  $('eBody').textContent = gift.letter.trim() || LETTER;
  $('eFrom').textContent = gift.from.trim();
  $('eFrom').hidden = !gift.from.trim();
  $('ePics').replaceChildren(
    ...gift.photos.slice(0, 8).map((p, i) => {
      const m = new Image();
      m.src = p;
      m.alt = `여행 사진 ${i + 1}`;
      m.style.rotate = `${[-5, 3, -2, 6, -4, 2, 5, -3][i]}deg`;
      return m;
    }),
  );
  $('ePics').hidden = !gift.photos.length;
  const [y, mo, d] = gift.date.split('-').map(Number);
  $('eSum').textContent = `${gift.date ? `${y}년 ${mo}월 ${d}일, ` : ''}우리는 오사카에서 약 ${
    fmt(F.path.total * NM)
  }km를 날아 집에 돌아왔어요.`;
  $('eBeen').textContent = `다녀온 곳: ${gift.places.join(', ')}`;
  $('eBeen').hidden = !gift.places.length;
  $('fly').style.visibility = 'hidden';
  $('end').hidden = false;
  requestAnimationFrame(() => $('end').classList.add('on'));
  $('again').focus({ preventScroll: true });
}
$('again').onclick = () => {
  hideEnd();
  dissolve(1);
  setCam('film', 1);
  fly.mode = 'film';
  seek(SHOTS[0].a);
  capI = -1;
  setPlay(true);
};
$('sky').onclick = () => {
  hideEnd();
  fly.ended = true;
  setCam('free');
  Object.assign(orb, { az: -95, el: 1.9, d: 104 });
  say('손가락이나 마우스로 끌어서 하늘을 둘러보세요.');
};
