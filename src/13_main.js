// ---------------------------------------------------------------------
//  반복: 시간 → 비행기 → 카메라 → 하늘 → 땅 → 그리기
// ---------------------------------------------------------------------
const MAXPX = HQ ? 3.7e6 : 1.5e6,
  RS = { k: 1, want: 1, n: 0, sum: 0, skip: 90, was: 0, from: 1, miss: 0, lock: false, up: 0 },
  capR = (r) => Math.min(r, Math.sqrt(MAXPX / (innerWidth * innerHeight))) * RS.k;
let lite = false, upNow = [];
function resize() {
  const w = innerWidth, h = innerHeight, r = capR(ratio);
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(w * r), Math.round(h * r), false);
  sizePost(renderer.domElement.width, renderer.domElement.height);
  camera.aspect = w / h;
  if (fly.mode === 'board') {
    if (w < 760) camera.setViewOffset(w, h, 0, h * .49 - clamp(h - 478, 176, h * .46) / 2, w, h);
    else camera.setViewOffset(w, h, Math.min(250, w * .17), -h * .04, w, h);
  }
  camera.updateProjectionMatrix();
  if (fly.on) drawProfile();
}
// 캔버스는 크기를 바꾸는 순간 지워진다. 그린 뒤에 바꾸면 빈 화면이 한 장 번쩍이므로, 적어 두었다가 다음 장을 그리기 직전에 바꾼다
let drawing = false, sized = false, tuned = false;
addEventListener('resize', () => {
  sized = true;
});
const photoCam = new THREE.PerspectiveCamera(45, 1, .001, 10);
let last = performance.now(), visK = 1, fadeK = 0, fadeOn = false;
const born = last;
// 화면 한 점이 지형 타일 한 점보다 조금 촘촘해지도록 타일을 나눈다. 줌 렌즈로 당겨 보는 장면은 앞쪽이 흔들려 흐리므로 덜 나눈다
// 땅을 얼마나 잘게 나눌지. 화면이 아주 촘촘해도(레티나 등) 세로 1100점을 넘는 만큼은 받지 않는다. 눈으로는 거의 같은데 받는 양은 절반 이하가 된다
const detOf = (cam, y) =>
  Math.min(hdr.height, 1100) / (256 * (HQ ? (lite ? 2.4 : 1.55) : 2.6) * 2 * Math.tan(cam.fov * D2R / 2)) *
  clamp(1.25 - y * .012, .9, 1.2) * (cam.userData.st ? .42 : 1) * (cam.userData.k || 1);
function sunVis(cur) { // 비행기가 구름 그늘에 들어갔는지
  if (cur.y > 4.3) return 1;
  const s = cloudU.uLd.value, y0 = Math.max(cur.y, .95), dl = (4.3 - y0) / 14;
  let od = 0;
  for (let i = 0; i < 14; i++) {
    const al = y0 + (i + .5) * dl,
      k = (al - cur.y) / Math.max(s.y, .07),
      w = wxAt(cur.x + s.x * k, cur.z + s.z * k),
      hn = (al - w[2]) / Math.max(.1, w[1] - w[2]);
    if (hn > 0 && hn < 1) od += Math.max(0, w[0] - .5) * 2 * dl;
  }
  return .08 + .92 * Math.exp(-od * 5);
}
let duskS = null, nightS = 0, nightT = 0; // 도착한 때부터 노을이 가장 고운 순간까지, 거기서 별이 뜰 때까지 몇 초인지
function toDusk() {
  const e = (s) => sunMoon(jd0() + (T_END + s) / 86400, 37.46, 126.44).sun.alt,
    till = (alt, s) => {
      if (e(s) < alt) return s;
      const s0 = s;
      while (s < s0 + 86400 && !(e(s) < alt && e(s + 300) < e(s))) s += 300;
      let a = s - 300, b = s;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2;
        if (e(m) < alt) b = m;
        else a = m;
      }
      return b;
    };
  const d = till(-2.3, 0);
  nightS = till(-13, d) - d;
  return d;
}
function step(now, dt) {
  U.uTime.value = now * .001 % 1000;
  U.uWT.value = now * .001 % 5000;
  U.uWind.value.set(now * 4e-6 % 1000, now * 2e-6 % 1000);
  if (fly.on && fly.play) advance(dt);
  if (holdT > 0) holdT = Math.max(0, holdT - dt);
  const cur = sample(fly.t), snap = jump;
  jump = false;
  if (snap) hurry = true;
  if (fly.ended) {
    endT += dt;
    if (duskS === null) duskS = toDusk();
    if (fly.mode === 'free' && endT > 9.5) nightT += dt;
    skyShift = (duskS && duskS * smooth(.8, 9.5, endT) + Math.min(300, Math.max(0, endT - 9.5) * 12)) +
      nightS * smooth(0, 16, nightT);
  }
  updatePlane(cur, now, dt, snap);
  updateCamera(cur, now, dt, snap);
  visK = snap ? sunVis(cur) : lerp(visK, sunVis(cur), 1 - Math.exp(-dt * 3));
  skyNow.vis = visK;
  updateSky(cur);
  updateEnv(cur, now, snap);
  updateSea(now);
  camera.userData.st = NOW.st !== undefined;
  upNow = upcoming(cur);
  updateTerrain(upNow);
  cloudU.uGl.value = smooth(6, 16, skyNow.sunAlt);
  updateTrail(cur);
  updateCranes(cur, now, dt, snap);
  updateLights(cur, now);
  ships(cur.t);
  if (typeof updateCity === 'function') updateCity(cur);
  const s = SHOTS[fly.shot];
  photoClock =
    fly.on && !fly.ended && (fly.mode === 'film' ? s.photo : cur.t > PHOTO_T0 && cur.t < PHOTO_T0 + photoSec * 13)
      ? (fly.mode === 'film' ? (cur.t - s.a) / rateAt(cur.t) : (cur.t - PHOTO_T0) / 13)
      : -1;
  updatePhotos(photoClock, now);
  updateLabels(dt);
  if (fly.on) {
    updateHud(cur);
    updateStory(dt);
    sound.engine(cur, wasWin);
  }
  if (fly.ended && !endShown && fly.mode === 'film' && endT > letterAt) showEnd();
  if (fadeK < 1) {
    if (!fadeOn && (now - born > 8000 || (frame > 12 && netOK > 20 && waiting < 3))) fadeOn = true;
    if (fadeOn) fadeK = Math.min(1, fadeK + Math.min(dt, .05) / 1.1);
    finMat.uniforms.uFade.value = smooth(0, 1, fadeK);
  } // 첫 풍경이 준비되면 서서히 밝아진다
  render(wasWin && typeof renderCabin === 'function' ? renderCabin(cur) : null);
  if (frames.some((f) => f.g.visible)) {
    photoCam.fov = camera.fov;
    photoCam.aspect = camera.aspect;
    photoCam.updateProjectionMatrix();
    renderer.setRenderTarget(null);
    renderer.render(photoScene, photoCam);
  }
  if (wantShot) {
    wantShot = false;
    canvas.toBlob((b) => {
      if (b) {
        save(b, `${titleOf()}${gift.date && ` ${gift.date}`}.png`);
        say('이 순간을 사진으로 저장했어요.');
      }
    }, 'image/png');
  }
}
// 초당 60장을 지키도록 해상도를 조절한다. 눈에 띄지 않게 장면이 바뀔 때 바꾸고, 많이 느릴 때만 바로 바꾼다
function retune() {
  if (!drawing) {
    tuned = true;
    return;
  }
  if (Math.abs(RS.want - RS.k) < .015) return;
  RS.from = RS.k;
  RS.k = RS.want;
  RS.n = RS.sum = 0;
  RS.skip = 40;
  resize();
}
function tune(raw) {
  if (document.hidden || raw > .2 || !fly.on || busy > 7) return;
  if (RS.skip > 0) {
    RS.skip--;
    return;
  }
  RS.sum += Math.min(raw, .07);
  if (++RS.n < 50) return;
  const avg = RS.sum / RS.n;
  RS.n = RS.sum = 0;
  if (RS.lock) return;
  if (avg > .0195) {
    if (RS.was && RS.k < RS.from && avg > RS.was * .965) {
      if (++RS.miss > 1) {
        RS.want = Math.min(1, RS.from * 1.1);
        RS.lock = true;
        retune();
        return;
      }
    } // 낮춰도 빨라지지 않으면(절전 모드 등) 화질을 지킨다
    RS.was = avg;
    RS.up = performance.now() + 24000;
    if (RS.k > .62) {
      RS.want = Math.max(.6, RS.k * clamp(.0162 / avg, .78, .93));
      if (avg > .0245) {
        cReset = 3;
        retune();
      }
    } else if (!lite) {
      lite = true;
      Object.assign(CQ, HQ ? { n: 64, k: .03, l: 4, g: 2.3 } : { n: 40, k: .045, l: 3, g: 3 });
    }
  } else {
    RS.miss = 0;
    RS.was = 0;
    if (avg < .0174 && RS.k < 1 && performance.now() > RS.up) RS.want = Math.min(1, RS.k * 1.07);
  }
}
// 120Hz 처럼 빠른 화면에서는 두 번에 한 번만 그린다. 들쭉날쭉한 90장보다 고른 60장이 매끄럽고, 기기도 덜 뜨거워진다
let lastTick = last, tickN = 0, every = 1;
const gaps = [];
function loop(now) {
  requestAnimationFrame(loop);
  const d = now - lastTick;
  lastTick = now;
  if (d > 3 && d < 60 && gaps.push(d) > 40) {
    gaps.sort((a, b) => a - b);
    every = Math.max(1, Math.floor(16.67 / gaps[10] + .35));
    gaps.length = 0;
  }
  if (++tickN % every) return;
  const raw = (now - last) / 1000;
  last = now;
  if (window.__hold) return;
  drawing = true;
  if (tuned) {
    tuned = false;
    retune();
  }
  if (sized) {
    sized = false;
    resize();
  }
  step(now, Math.min(.1, raw));
  drawing = false;
  tune(raw);
}
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (sound.ctx) document.hidden ? sound.ctx.suspend() : sound.ctx.resume();
});
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  say('화면이 멈췄어요. 새로고침하면 다시 볼 수 있어요.');
  $('msg').style.opacity = 1; // 새로고침할 때까지 지우지 않는다
});
season();
paintLivery();
resize();
await loadPhotos();
fillForm();
if (gift.photos.length && !embedded) $('more').open = true;
inkFonts();
$('webfont').addEventListener('load', inkFonts); // 글꼴 목록은 화면을 막지 않고 뒤따라 온다
if (!HOME) say('이 파일만으로는 땅 사진을 불러올 수 없어요. 웹 주소로 열어 주세요.');
else {
  setTimeout(() => {
    if (netBad > 6 && !netOK) say('지형과 위성사진을 불러오지 못했어요. 인터넷에 연결하면 진짜 풍경이 보여요.');
  }, 9000);
}
window.__trip = {
  set fade(v) {
    fadeK = v;
    finMat.uniforms.uFade.value = v;
  },
  get waiting() {
    return waiting;
  },
  buildName,
  cityT,
  get cityOn() {
    return cityOn;
  },
  work,
  sample,
  APS,
  groundRaw,
  wxAt,
  cloudU,
  dems,
  fly,
  seek,
  setPlay,
  setCam,
  step,
  U,
  camera,
  plane,
  scene,
  world,
  renderer,
  skyNow,
  gift,
  orb,
  look,
  SHOTS,
  act,
  cloudMat,
  compMat,
  finMat,
  render,
  THREE,
  get camAbs() {
    return camAbs;
  },
  get endT() {
    return endT;
  },
  set endT(v) {
    endT = v;
  },
  set cReset(v) {
    cReset = v;
  },
  settle: () => busy === 0 && jobs.size === 0,
  stats: () => ({
    sats: sats.size,
    flat: [...sats].filter((r) => r.z > 4 && r.tex === NO_SAT).length,
    dems: dems.size,
    shown: shown.length,
    busy,
    jobs: jobs.size,
    netOK,
    netBad,
    ratio: capR(ratio),
    RS,
    px: [hdr.width, hdr.height],
    lite,
    tris: renderer.info.render.triangles,
    calls: renderer.info.render.calls,
    z: shown.reduce((m, t) => (m[t.z] = (m[t.z] || 0) + 1, m), {}),
  }),
};
requestAnimationFrame(loop);
