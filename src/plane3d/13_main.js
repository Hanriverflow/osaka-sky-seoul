// ---------------------------------------------------------------------
//  반복: 이야기 → 보기 → 비행기 → 이름표 → 종이 그림자 → 그리기
// ---------------------------------------------------------------------
plane.scale.setScalar(1000);                    // 모델은 km 단위 세상에 맞춰 0.001 배로 만들어져 있다. 여기서는 m 로 본다
Object.assign(act, { gear: 0, flap: 0, sp: 0 }); posePlane();   // 날고 있는 모습: 바퀴를 넣고 플랩을 접는다
const MAXPX = HQ ? 6e6 : 2.5e6;                 // 아주 큰 화면에서는 이만큼의 점만 그린다
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; dirty = true; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAXPX / (w * h)))); renderer.setSize(w, h, false); camera.aspect = w / h;
  seat.w = w; seat.h = h; seat.stale = seat.snap = true;
}
// 그림이 놓일 자리. 넓은 화면에서는 글이 놓일 왼쪽을 비우고 비행기를 오른쪽으로 보낸다 (늘 같은 자리)
// 좁은 화면에서는 글의 아래 끝(T)과 조작판의 위 끝(B) 사이의 빈 띠가 그림의 자리다. 띠는 화면에 놓인 글과 조작판을 재서 구한다
//   구도에 상자가 적혀 있으면(CH 의 phone.box) 그 상자를 띠 한가운데에 놓고, 띠가 상자보다 낮으면 그만큼 그림을 줄인다
//   그림을 줄여도 쪽지의 글자는 줄지 않는다. 상자의 위아래 끝 EDGE px 은 쪽지가 차지한다고 보고, 그 안쪽만 줄인다
//   상자가 없는 구도(처음 세 장)는 예전처럼 화면 높이의 55% 자리에 놓는다. 구도의 oy 만큼 더 올린다
// 눕힌 화면(눕혀 든 휴대폰)에서는 왼쪽 칸(오른쪽 끝 L)이 글과 조작판으로 꽉 찬다. 그림을 그 오른쪽 빈 곳의 한가운데로 보내고, 빈 곳이 좁으면 줄인다
//   그림이 차지하는 폭은 화면 높이의 SIDEFIT 배로 본다. 장마다 다르면 CH 의 side.fit 에 적는다 (작게 적을수록 그림이 덜 줄어든다)
// 자리는 매 장 재지 않는다. 창의 크기가 바뀌었을 때, 장이 바뀌었을 때, 글이나 조작판의 크기가 바뀌었을 때(글꼴이 뒤늦게 도착하거나 한마디가 세 줄이 되었을 때)만 다시 잰다
//   s: 그림을 줄이는 배율 / ox, oy: 그림을 왼쪽·위로 옮기는 거리(px. 바라보는 점은 화면 한가운데에서 그만큼 옮겨진 곳에 보인다)
const seat = { w: 1, h: 1, T: 0, B: 1, L: 0, ch: -1, stale: true, snap: true, s: 1, ox: 0, oy: 0, on: '' }, PAD = 6, EDGE = 28, SMALL = .4, SIDEFIT = 1.3, chsBox = document.querySelector('#top .chs'), panelBox = $('panel');
{ const ro = new ResizeObserver(() => { seat.stale = true; }); for (const c of CH) { for (const e of c.el.children) ro.observe(e); if (c.panel) ro.observe(c.panel); } }
function settle(dt) {
  const nar = NARROW(), low = !nar && SIDEWAYS(), c = CH[chNow], b = nar && shot.box, w = seat.w, h = seat.h; if (chNow !== seat.ch) { seat.ch = chNow; seat.stale = true; }
  // 글과 조작판은 나타날 때 조금 미끄러져 들어온다. 그 움직임에 속지 않도록, 움직이지 않는 틀에서 잰 자리에 같은 틀 안에서의 거리를 더한다
  if (seat.stale && (nar || low)) {
    seat.stale = false; const tb = chsBox.getBoundingClientRect(), pb = panelBox.getBoundingClientRect(), ph = c.panel?.offsetHeight || 0;
    seat.T = tb.top + c.el.lastElementChild.getBoundingClientRect().bottom - c.el.getBoundingClientRect().top; seat.B = ph ? pb.bottom - ph : h; seat.L = Math.max(tb.right, ph ? pb.right : 0);
  }
  let s = 1, ox = nar ? 0 : -w * .09, oy = nar ? h * (view.oy - .05) : -h * .03;
  if (b) { const U = 1.12 * h / wide(), up = b[0] * U - EDGE, need = (b[0] + b[1]) * U - 2 * EDGE; s = clamp((seat.B - seat.T - 2 * (PAD + EDGE)) / need, SMALL, 1); oy = h / 2 - (seat.T + seat.B - need * s) / 2 - up * s; }
  else if (low) { const room = w - seat.L - PAD; s = clamp(room / ((shot.fit || SIDEFIT) * h), SMALL, 1); ox = room / 2 - w / 2; }
  const k = seat.snap || CALM ? 1 : 1 - Math.exp(-dt * 7), ease = (q, to, near) => { seat[q] = Math.abs(to - seat[q]) < near ? to : seat[q] + (to - seat[q]) * k; }; seat.snap = false; ease('s', s, 1e-4); ease('ox', ox, .05); ease('oy', oy, .05);
}
function frame() {
  const w = seat.w, h = seat.h, on = `${w} ${h} ${seat.ox.toFixed(2)} ${seat.oy.toFixed(2)} ${seat.s.toFixed(4)}`; if (on === seat.on) return; seat.on = on;
  camera.zoom = seat.s; camera.setViewOffset(w, h, seat.ox, seat.oy, w, h); camera.updateProjectionMatrix();
}
// 캔버스는 크기를 바꾸는 순간 지워진다. 적어 두었다가 다음 장을 그리기 직전에 바꿔야 빈 화면이 번쩍이지 않는다
let last = performance.now(), sized = true, frames = 0; addEventListener('resize', () => { sized = true; });
function step(now, dt) {
  if (sized) { sized = false; resize(); } updateStory(dt, now); settle(dt); updateView(now, dt);
  const w = now * .001, q = CALM ? 0 : pose.bob;   // 둥실 떠 있는 느낌. 그 위에 장면이 바라는 자세를 얹는다
  plane.position.y = pose.y + q * .25 * Math.sin(w * .8); plane.rotation.set(pose.pitch + q * .008 * Math.sin(w * .6), -pose.yaw, -pose.roll + q * .014 * Math.sin(w * .47 + 1)); for (const f of fans) f.rotation.z += (CALM ? 0 : 1) * dt * 2.4 * pose.fan;
  plane.updateMatrixWorld(true); camera.updateMatrixWorld(); updateTags(dt); drawScenes(dt, now); sheet(Math.max(wt[0], wt[2])); if (NARROW()) layNotes(dt, seat.T + 2, seat.B - 2); else layNotes(dt, 4, seat.h - 4);
  paperShadow(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
  if (++frames === 2) canvas.classList.add('on');
}
const due = pacer(last);
function loop(now) { requestAnimationFrame(loop); if (!due(now)) return; const dt = Math.min(.1, (now - last) / 1000); last = now; step(now, dt); }
paintLivery();
// 글꼴은 화면을 막지 않고 뒤따라 온다. 도착하면 비행기의 이름을 그 글꼴로 다시 쓰고, 이름표와 쪽지의 폭을 다시 잰다
const inkFonts = () => document.fonts?.load('700 40px "Gowun Batang"', gift.name + '하늘길호').then(() => document.fonts.ready).then(() => { paintLivery(); dirty = true; noteGen++; }).catch(() => {}); inkFonts(); $('webfont').addEventListener('load', inkFonts);
window.__plane3d = { THREE, sound, renderer, scene, camera, plane, body, paper, sun, view, aim, HOME, seat, NARROW, SIDEWAYS, handText, act, posePlane, gift, step, A320, PARTS, liv, wheels, units, tags, select, partAt, CH, SCENES, pose, wt, goTo, deco, decoP, fans, flaps, slats, spoil, ails, elevs, rud, legs, aero: { AERO, ENGINE, isa, liftCoef, liftMax, alphaFor, dragCoef, airForce, speedFor, thrustMax, cruise, takeoff, landing, engineAt }, get ex() { return ex; }, get sel() { return sel; }, get ch() { return chNow; }, get frames() { return frames; } };
requestAnimationFrame(loop);
