// ---------------------------------------------------------------------
//  이야기: 아래로 내려가면 비행기가 부품으로 흩어지고, 더 내려가면 다시 모인다
//  흩어져 있을 때는 부품마다 이름표가 달린다. 이름표나 부품을 누르면 그 부품이 하는 일을 적은 쪽지가 나온다
// ---------------------------------------------------------------------
// 장: at = 그 장에서 멈춰 서는 자리 (화면 높이를 1 로 보고, 맨 위에서 내려간 거리) / from = 그 장이 시작되는 자리 (적지 않으면 앞 장과의 한가운데)
//     shot = 보는 곳 (10_view 의 HOME 과 같은 꼴) / phone = 좁은 화면에서 shot 위에 덮어쓸 값
//     phone.box = [위, 아래]: 그 구도에서 그림(비행기·화살표·쪽지)이 바라보는 점에서 위로, 아래로 차지하는 높이. 화면 폭을 1 로 본 값이다 (좁은 화면에서 그림의 크기는 폭을 따른다)
//       좁은 화면에서는 이 상자를 글과 조작판 사이의 빈 띠 한가운데에 놓고, 띠가 상자보다 낮으면 그만큼 그림을 줄인다 (13_main 의 settle)
//       그림을 위로 올리려면 아래 값을 키우고, 그림을 더 줄이려면 두 값을 함께 키운다. 조작판을 움직인 모든 상태에서 잰 범위를 적는다
//     side = 눕힌 화면(눕혀 든 휴대폰)에서 shot 위에 덮어쓸 값. side.fit = 그 구도에서 그림이 차지하는 폭 (화면 높이를 1 로 본 값. 적지 않으면 1.3)
const CH = [
  { id: 'intro', at: 0, from: 0 }, { id: 'parts', at: 1.7, from: .38 }, { id: 'whole', at: 3.2, from: 2.62 },
  { id: 'forces', at: 4.5, shot: { az: -106, el: 7, d: 88, up: 4, z: -4 }, phone: { d: 80, up: 3, z: -1, box: [.26, .41] } },
  { id: 'wing', at: 5.8, shot: { az: -96, el: 4, d: 21, x: -9.6, up: -.5, z: -1.2 }, phone: { d: 18, z: .8, box: [.27, .25] } },
  { id: 'engine', at: 7.1, shot: { az: -104, el: 7, d: 15, x: -5.75, up: -2.45, z: -6.9 }, phone: { d: 12.7, z: -4.9, up: -1.6, box: [.31, .48] } },
  { id: 'turn', at: 8.4, shot: { az: 16, el: 26, d: 118, f: 24, x: -7, up: -1, z: -5 }, phone: { az: 8, el: 24, d: 104, x: 0, up: 0, z: -6, box: [.42, .36] } },
  { id: 'phases', at: 9.7, shot: { az: -10, el: 23, d: 50, x: -9.3, up: 0, z: 3 }, phone: { d: 32, x: -9.5, up: 2.5, z: 1, box: [.33, .51] } },
  { id: 'inside', at: 11, shot: { az: -120, el: 23, d: 62, up: .5, z: 0 }, phone: { d: 60, box: [.34, .34] } },
  { id: 'end', at: 12.3, shot: { az: -126, el: 13, d: 66, up: 2.6, z: 1 }, phone: { d: 66, box: [.36, .3] } },
];
CH.forEach((c, i) => { c.from ??= (CH[i - 1].at + c.at) / 2; c.el = document.querySelector(`#top .ch[data-ch="${c.id}"]`); c.panel = document.querySelector(`#panel .ctl[data-ch="${c.id}"]`); });
const TRACK = CH[CH.length - 1].at, DOTS = [...document.querySelectorAll('#dots button')]; document.documentElement.style.setProperty('--len', TRACK + 1);
let chNow = -1, sel = null, dirty = true;        // 지금의 장, 고른 부품, 이름표의 크기와 피할 자리를 다시 재야 하는지
// 좁은 화면: 글이 위에, 조작판이 맨 아래에, 그림이 그 사이에 놓이는 화면. 세워 든 휴대폰과 태블릿(폭 1100px 까지), 그리고 폭이 760px 에 못 미치는 창
//   (그런 창이라도 옆으로 길고 높이가 480px 에 못 미치면, 곧 눕혀 든 휴대폰이면 위아래로 쌓을 자리가 없어서 넓은 화면으로 친다)
//   좁은지 넓은지는 여기 한 곳에서만 묻는다. 이 조건은 shell.html 의 "좁은 화면" @media 와 글자 그대로 같아야 한다
const NARROW_Q = matchMedia('(max-aspect-ratio: 1/1) and (max-width: 1100px), (max-width: 759.98px) and (min-height: 480px)'), NARROW = () => NARROW_Q.matches;
// 눕힌 화면: 넓은 화면 가운데 높이가 모자란 것 (눕혀 든 휴대폰). 왼쪽 칸이 글과 조작판으로 꽉 차서, 그림은 그 오른쪽에만 놓을 수 있다. shell.html 의 "넓지만 낮은 화면" @media 와 글자 그대로 같아야 한다
const SIDEWAYS_Q = matchMedia('(min-width: 760px) and (max-height: 560px), (max-width: 759.98px) and (max-height: 479.98px) and (min-aspect-ratio: 1001/1000)'), SIDEWAYS = () => SIDEWAYS_Q.matches;
// 장마다 구도를 화면에 맞게 고쳐 쓸 수 있다: 좁은 화면에서는 phone, 눕힌 화면에서는 side 에 적은 값이 shot 의 값을 덮는다
// 장면이 shot() 으로 다른 구도를 내놓으면 (몸통 속에서 한 곳에 다가갔을 때) 그것을 쓴다
const shotOf = ch => { const c = SCENES[ch.id]?.shot?.() || ch; return !c.shot ? HOME : NARROW() && c.phone ? { ...c.shot, ...c.phone } : SIDEWAYS() && c.side ? { ...c.shot, ...c.side } : c.shot; };
// 창이 좁은 화면, 눕힌 화면, 넓은 화면의 경계를 넘나들면, 그 장을 보는 자리를 다시 잡는다
for (const q of [NARROW_Q, SIDEWAYS_Q]) q.addEventListener('change', () => { if (chNow >= 0) lookFrom(shotOf(CH[chNow])); });
const scrollMax = () => Math.max(1, document.documentElement.scrollHeight - innerHeight), progress = () => clamp(scrollY / scrollMax());
const goTo = i => scrollTo({ top: CH[i].at / TRACK * scrollMax(), behavior: CALM ? 'auto' : 'smooth' });

// 장면: 원리를 보여 주는 장마다 하나씩 (12_*.js 가 채운다). enter(): 그 장에 들어설 때 / leave(): 나갈 때
//   shot(): 장의 구도 대신 쓸 구도 / tap(x, y): 그림을 짧게 눌렀을 때 (화면의 점)
//   drive(want, dt, now): 비행기가 취할 자세를 want 에 적는다 / draw(w, dt, now): 덧그림을 그린다. w 는 그 장이 화면에 나와 있는 정도 (0~1). 0 이 되는 순간에도 한 번 불린다
const SCENES = {};
// 비행기의 자세. y: 높이(m) / pitch·roll·yaw: 기수를 든 각·오른쪽으로 기운 각·기수를 오른쪽으로 돌린 각(rad) / gear…rud: 움직이는 부품(act) / fan: 팬이 도는 빠르기 / bob: 둥실거림
const REST = { y: 0, pitch: 0, roll: 0, yaw: 0, gear: 0, flap: 0, sp: 0, ail: 0, elev: 0, rud: 0, fan: 1, bob: 1 }, pose = { ...REST }, want = { ...REST }, wt = CH.map(() => 0);
{ let at = null; try { at = sessionStorage.getItem('osaka-plane-at'); sessionStorage.removeItem('osaka-plane-at'); } catch { /* 저장소 사용 불가 */ } if (at) scrollTo({ top: +at * scrollMax(), behavior: 'instant' }); }   // 말투를 바꿔 다시 열었으면 보던 자리로 간다
if (GROWN) DOTS.forEach((d, i) => d.setAttribute('aria-label', CH[i].el.querySelector('h1, h2').textContent.replace(/\s+/g, ' ').trim()));
let hinted = false;                              // 도움말을 치웠는지
function updateStory(dt, now) {
  const u = progress() * TRACK, to = smooth(.26, 1.22, u) * (1 - smooth(2.18, 3.04, u));   // 흩어짐: 처음에는 0, 둘째 장에서 1, 셋째 장에서 다시 0
  setExplode(CALM || Math.abs(to - ex) < .0004 ? to : ex + (to - ex) * (1 - Math.exp(-dt * 9))); sound.explode(ex);
  let ch = 0; while (ch < CH.length - 1 && u >= CH[ch + 1].from) ch++;
  if (ch !== chNow) {
    SCENES[CH[chNow]?.id]?.leave?.(); sound.page(chNow, ch); chNow = ch; select(null); dirty = true; lookFrom(shotOf(CH[ch])); SCENES[CH[ch].id]?.enter?.();
    CH.forEach((c, i) => { c.el.classList.toggle('on', i === ch); c.panel?.classList.toggle('on', i === ch); DOTS[i].setAttribute('aria-current', i === ch); });
  }
  if (!hinted && scrollY > 24) { hinted = true; $('hint').classList.add('off'); }
  // 자세: 지금 장이 바라는 자세로 부드럽게 옮겨 간다. 부품이 흩어질 때 바퀴가 내려오는 것은 흩어진 정도를 그대로 따른다
  const k = CALM ? 1 : 1 - Math.exp(-dt * 5); Object.assign(want, REST); SCENES[CH[ch].id]?.drive?.(want, dt, now);
  for (const q in pose) pose[q] = Math.abs(want[q] - pose[q]) < 1e-4 ? want[q] : pose[q] + (want[q] - pose[q]) * k;
  const A = { gear: Math.max(pose.gear, smooth(0, .45, ex)), flap: pose.flap, sp: pose.sp, ail: pose.ail, elev: pose.elev, rud: pose.rud }; let moved = false;
  for (const q in A) if (act[q] !== A[q]) { act[q] = A[q]; moved = true; } if (moved) posePlane();
  for (let i = 0; i < CH.length; i++) { const t = i === ch ? 1 : 0; wt[i] = Math.abs(t - wt[i]) < .004 ? t : wt[i] + (t - wt[i]) * (CALM ? 1 : 1 - Math.exp(-dt * 6)); }
}
// 덧그림은 카메라와 비행기의 자리가 정해진 다음에 그린다. 나와 있는 장만, 그리고 막 사라진 장을 마지막으로 한 번
const drawn = CH.map(() => true);      // 처음 한 번은 모든 장면을 세기 0 으로 그려서, 저마다 덧그림을 치워 두게 한다
function drawScenes(dt, now) { CH.forEach((c, i) => { const s = SCENES[c.id], on = wt[i] > 0; if (s?.draw && (on || drawn[i])) { s.draw(wt[i], dt, now); drawn[i] = on; } }); }
DOTS.forEach((d, i) => { d.onclick = () => goTo(i); });

// 부품을 고른다: 산호색을 입히고 쪽지를 연다. null 이면 닫는다
function select(id) {
  if (id === sel) return; sel = id; tintPart(id); dirty = true; for (const t of tags) t.b.classList.toggle('sel', t.q.id === id);
  const q = PARTS.find(q => q.id === id); $('card').classList.toggle('on', !!q); if (q) { $('card-name').textContent = q.name; $('card-n').textContent = `${q.n}개`; $('card-does').textContent = q.does; }
}
$('card-x').onclick = () => select(null);
addEventListener('keydown', e => { if (e.key === 'Escape') select(null); });
// 끌지 않고 짧게 누르면 그 자리의 부품을 고른다. 빈 곳을 누르면 쪽지를 닫는다. 누른 시간은 손가락이 닿고 떨어진 시각(timeStamp)으로 잰다. 처리한 시각으로 재면 화면이 밀릴 때 짧게 눌러도 길게 누른 것이 된다
let press = null;
canvas.addEventListener('pointerdown', e => { press = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
canvas.addEventListener('pointerup', e => { const p = press; press = null; if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6 || e.timeStamp - p.t > 600) return; const r = canvas.getBoundingClientRect(), s = SCENES[CH[chNow]?.id]; if (s) return s.tap?.(e.clientX - r.left, e.clientY - r.top); select(partAt(e.clientX - r.left, e.clientY - r.top)); });
canvas.addEventListener('pointercancel', () => { press = null; });

// 이름표. 여러 장인 부품은 가운데 것에 달고(MID), 좁은 화면에서는 작은 부품의 이름표를 뺀다(MINOR). 뺀 것도 부품을 누르면 나온다
const tagBox = $('tags'), lineBox = $('lines'), SVG = 'http://www.w3.org/2000/svg', MID = { slat: '3', flap: '2', spoiler: '3', fairing: '2' }, MINOR = new Set(['fairing', 'pylon', 'nozzle', 'belly', 'antenna']);
const NEAR = { belly: 1.6, cockpit: 1.1 };       // 몸통 한가운데에 있는 부품은 보는 쪽으로 이만큼(m) 옮긴 자리를 가리킨다
const tags = PARTS.map(q => {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'tag', textContent: q.name }); b.dataset.part = q.id; b.onclick = () => select(sel === q.id ? null : q.id); tagBox.append(b);
  const ln = document.createElementNS(SVG, 'line'), dot = document.createElementNS(SVG, 'circle'); dot.setAttribute('r', 2.6); lineBox.append(ln, dot);
  return { q, b, ln, dot, a: 0, on: false, w: 0, h: 0, ax: 0, ay: 0, tx: 0, ty: 0, x: 0, y: 0, far: 0, dir: 0, pick: -1, next: -1, rank: 99, u: null };   // a: 진하기 / ax, ay: 가리키는 점 / tx, ty: 가려는 자리 / x, y: 지금 자리 (이름표의 한가운데, 화면의 점) / pick: 지난번에 고른 자리 / u: 가리키는 낱개
});
// right: 오른쪽 가장자리의 점을 가리지 않게 비워 두는 폭. 점을 누르는 자리가 넓어지면(손가락으로 누르는 화면) 그만큼 더 비운다
let side = 'L', blocks = [], right = 40; const tagV = V(), bxs = [], bys = [], dotBox = $('dots');
const unitOf = id => units.get(`${id}:`) || units.get(`${id}:${side}${MID[id] || ''}`) || units.get(`${id}:5`);
function updateTags(dt) {
  const show = smooth(.6, .95, ex), any = show > 0 || !!sel; tagBox.classList.toggle('on', any); if (!any) return;
  const W = canvas.clientWidth, H = canvas.clientHeight, small = W < 600, gap = small ? 24 : 38;
  if (dirty) { dirty = false; for (const t of tags) { t.w = t.b.offsetWidth; t.h = t.b.offsetHeight; } blocks = [document.querySelector('#top .ch.on'), $('snd'), $('card').classList.contains('on') && $('card')].filter(Boolean).map(e => e.getBoundingClientRect()); right = Math.max(40, W - dotBox.getBoundingClientRect().left + 2); }
  const px = v => { v.project(camera); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H]; };
  body.worldToLocal(tagV.copy(camera.position)); if (Math.abs(tagV.x) > 2) side = tagV.x > 0 ? 'R' : 'L';   // 카메라가 있는 쪽의 낱개에 이름표를 단다
  const [cx, cy] = px(plane.getWorldPosition(tagV)), L = [];
  for (const t of tags) {
    const id = t.q.id, u = t.u = unitOf(id); t.a = id === sel ? 1 : small && MINOR.has(id) ? 0 : show; if (!t.a) continue; L.push(t);
    tagV.copy(u.c0).add(u.off); tagV.x += (NEAR[id] || 0) * (side === 'R' ? 1 : -1); [t.ax, t.ay] = px(body.localToWorld(tagV));
    t.far = Math.hypot(t.ax - cx, t.ay - cy); t.dir = t.far < 8 ? -Math.PI / 2 : Math.atan2(t.ay - cy, t.ax - cx);   // 비행기 한가운데에서 바깥쪽을 보는 방향
  }
  // 자리 잡기: 가리키는 점 둘레의 여러 자리 가운데, 다른 이름표·글·쪽지·남의 점을 가리지 않고 화면 안에 드는 가장 가까운 자리를 고른다
  // 가운데에 몰려 있는 것부터 고른다. 바깥쪽 것은 밀려나도 갈 곳이 많다. 비행기가 둥실거려도 이름표가 이리저리 튀지 않도록,
  // 고르는 차례는 눈에 띄게 달라졌을 때만 바꾸고, 지난번에 고른 자리는 조금 봐주고, 아직 차례가 안 온 이름표가 지금 있는 자리는 되도록 넘보지 않는다
  for (let i = 1; i < L.length; i++) for (let j = i; j > 0 && (L[j - 1].rank - L[j].rank || L[j - 1].far - L[j].far) > 0; j--) [L[j - 1], L[j]] = [L[j], L[j - 1]];
  for (let i = 1; i < L.length; i++) for (let j = i; j > 0 && L[j - 1].far > L[j].far + 14; j--) [L[j - 1], L[j]] = [L[j], L[j - 1]];
  L.forEach((t, i) => { t.rank = i; });
  const hits = (x, y, hw, hh, o, ox, oy) => Math.abs(x - ox) < hw + o.w / 2 && Math.abs(y - oy) < hh + o.h / 2;
  for (let n = 0; n < L.length; n++) {
    const t = L[n]; let best = 1e9, bx = 0, by = 0;
    for (let r = 0; r < 6; r++) for (let i = 0; i < 16; i++) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8, dx = Math.cos(t.dir + turn), dy = Math.sin(t.dir + turn), far = gap * (1 + r * .8) + Math.min(t.w / 2 / Math.max(Math.abs(dx), .001), t.h / 2 / Math.max(Math.abs(dy), .001));
      const x0 = t.ax + dx * far, y0 = t.ay + dy * far, x = clamp(x0, 8 + t.w / 2, W - right - t.w / 2), y = clamp(y0, 8 + t.h / 2, H - 8 - t.h / 2), hw = t.w / 2 + 4, hh = t.h / 2 + 3;
      let c = Math.abs(turn) * 16 + r * 24 + Math.hypot(x - x0, y - y0) * 3 - (t.pick === r * 16 + i ? 20 : 0);
      for (let m = 0; m < L.length && c < best; m++) { const o = L[m]; if (m < n ? hits(x, y, hw, hh, o, bxs[m], bys[m]) : m > n && o.on && hits(x, y, hw, hh, o, o.tx, o.ty)) c += m < n ? 900 : 200; if (Math.abs(x - o.ax) < hw + 3 && Math.abs(y - o.ay) < hh + 3) c += o === t ? 400 : 110; }
      for (const q of blocks) if (c < best && x + hw > q.left - 6 && x - hw < q.right + 6 && y + hh > q.top - 6 && y - hh < q.bottom + 6) c += 2000;
      if (c < best) { best = c; bx = x; by = y; t.next = r * 16 + i; }
    }
    t.pick = t.next; bxs[n] = bx; bys[n] = by;
  }
  // 그래도 겹친 것이 남으면(좁은 화면에서 자리가 모자랄 때) 위아래로 조금씩 밀어서 뗀다
  for (let n = 0; n < 8; n++) { let moved = false;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j], ox = (A.w + B.w) / 2 + 4 - Math.abs(bxs[i] - bxs[j]), oy = (A.h + B.h) / 2 + 4 - Math.abs(bys[i] - bys[j]); if (ox <= 0 || oy <= 0) continue;
      const d = bys[i] <= bys[j] ? oy / 2 : -oy / 2; bys[i] = clamp(bys[i] - d, 8 + A.h / 2, H - 8 - A.h / 2); bys[j] = clamp(bys[j] + d, 8 + B.h / 2, H - 8 - B.h / 2); moved = true; }
    if (!moved) break; }
  L.forEach((t, i) => { t.tx = bxs[i]; t.ty = bys[i]; });
  const k = CALM ? 1 : 1 - Math.exp(-dt * 12);
  for (const t of tags) {
    if (!t.a) { if (t.on) { t.on = false; t.b.style.opacity = t.ln.style.opacity = t.dot.style.opacity = 0; t.b.classList.remove('live'); } continue; }
    if (!t.on) { t.on = true; t.x = t.tx; t.y = t.ty; } else { t.x += (t.tx - t.x) * k; t.y += (t.ty - t.y) * k; }
    t.b.style.transform = `translate(${(t.x - t.w / 2).toFixed(1)}px,${(t.y - t.h / 2).toFixed(1)}px)`; t.b.style.opacity = t.a.toFixed(2); t.b.classList.toggle('live', t.a > .05);
    const lx = clamp(t.ax, t.x - t.w / 2, t.x + t.w / 2), ly = clamp(t.ay, t.y - t.h / 2, t.y + t.h / 2), far = Math.hypot(lx - t.ax, ly - t.ay) > 3;   // 이름표의 가장자리에서 부품까지 선을 긋는다
    for (const [k2, v] of [['x1', lx], ['y1', ly], ['x2', t.ax], ['y2', t.ay]]) t.ln.setAttribute(k2, v.toFixed(1)); t.dot.setAttribute('cx', t.ax.toFixed(1)); t.dot.setAttribute('cy', t.ay.toFixed(1));
    t.ln.style.opacity = far ? t.a.toFixed(2) : 0; t.dot.style.opacity = t.a.toFixed(2);
  }
}
