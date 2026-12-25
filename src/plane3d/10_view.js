// ---------------------------------------------------------------------
//  보기: 끌어서 돌리고, 두 손가락으로 당겨 본다. 휠과 위아래로 미는 손짓은 페이지를 넘기는 데 쓴다
//  손가락으로는 옆으로 끌기 시작해야 비행기가 잡힌다. 잡은 뒤에는 위아래로도 기울일 수 있다
//  각도는 비행 페이지의 장면 표기와 같다. az 0 = 바로 뒤, + = 오른쪽 / el = 내려다보는 각 / d = 거리(m) / f = 화각
//  x, up, z = 바라보는 점(m). oy = 그 점을 화면에서 위로 올리는 정도(화면 높이의 비율. 좁은 화면에서 아래쪽 조작판에 가리지 않게)
// ---------------------------------------------------------------------
const HOME = { az: -122, el: 21, d: 69, f: 30, up: 1, x: 0, z: 0, oy: 0 }, LIM = { el: [3, 84], d: [26, 120] };
const view = { ...HOME }, aim = { ...HOME };    // view: 지금 보는 곳 / aim: 가려는 곳. view 가 aim 을 부드럽게 따라간다
let touched = false;                            // 손대기 전에는 천천히 좌우로 돌며 입체라는 것을 보여 준다
// 화면이 좁으면 비행기가 가로로 다 들어오도록 그만큼 물러선다. 세로로 긴 화면은 옆에 글이 없으니 비행기를 더 크게 잡는다
const wide = () => Math.max(1, lerp(1.12, 1.6, smooth(.7, 1.3, camera.aspect)) / camera.aspect);
function grab() { if (touched) return; touched = true; aim.az = view.az; }
function updateView(now, dt) {
  const k = CALM ? 1 : 1 - Math.exp(-dt * 7), sway = touched || CALM ? 0 : 6 * Math.sin(now * .00032);
  view.az += (aim.az + sway - view.az) * k; for (const q of ['el', 'd', 'f', 'up', 'x', 'z', 'oy']) view[q] += (aim[q] - view[q]) * k;
  const a = view.az * D2R, e = view.el * D2R, d = view.d * wide() * (1 + WIDE * ex);   // 부품이 흩어지면 다 보이게 물러선다
  camera.position.set(view.x + Math.sin(a) * Math.cos(e) * d, view.up + Math.sin(e) * d, view.z + Math.cos(a) * Math.cos(e) * d); camera.lookAt(view.x, view.up, view.z); frame();
  if (Math.abs(camera.fov - view.f) > .01) { camera.fov = view.f; camera.updateProjectionMatrix(); }
}
const zoom = k => { aim.d = swing() ? clamp(aim.d * k, shot.d * .7, shot.d * 1.2) : clamp(aim.d * k, LIM.d[0], LIM.d[1]); };
// 장이 바뀌면 그 장에서 보기 좋은 곳으로 간다. 돌아가는 길은 가까운 쪽으로
let shot = HOME;
function lookFrom(s) { shot = { ...HOME, ...s }; Object.assign(aim, shot, { az: view.az + n180(shot.az - view.az) }); if (s !== HOME) touched = true; }
// 원리 장면은 한쪽에서 본 그림이다. 많이 돌리면 단면은 옆으로 누워 선이 되고 쪽지만 허공에 남는다. 그래서 장마다 정한 각(°)까지만 돌아가고, 손을 놓으면 제자리로 돌아온다
// 여기 없는 장(처음 세 장)에서는 마음껏 돌린다
const SWING = { forces: 25, wing: 25, engine: 25, turn: 40, phases: 25, inside: 30, end: 40 }, TILT = 12, swing = () => SWING[CH[chNow]?.id];
function turnBy(az, el) {
  const s = swing(), off = n180(aim.az - shot.az), home = aim.az - off;
  aim.az = s ? home + clamp(off + az, -s, s) : aim.az + az; aim.el = clamp(aim.el + el, s ? Math.max(LIM.el[0], shot.el - TILT) : LIM.el[0], s ? shot.el + TILT : LIM.el[1]);
}
const goHome = () => Object.assign(aim, shot, { az: view.az + n180(shot.az - view.az) });
const pts = new Map(); let pinch = 0;     // 누르고 있는 손가락: [x, y, 움직인 횟수, 누를 때의 aim, 누를 때의 구도]
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button) return;   // 오른쪽 단추는 메뉴를 연다. 그러면 단추를 뗀 것을 알 길이 없어서, 마우스만 움직여도 비행기가 계속 따라 돈다
  canvas.setPointerCapture(e.pointerId); grab(); pts.set(e.pointerId, [e.clientX, e.clientY, 0, { ...aim }, shot]); pinch = 0; canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; if (e.pointerType === 'mouse' && !(e.buttons & 1)) return drop(e); const dx = e.clientX - p[0], dy = e.clientY - p[1], k = 240 / Math.min(innerWidth, innerHeight); p[0] = e.clientX; p[1] = e.clientY;
  // 손가락을 위아래로 밀면 브라우저가 페이지를 넘기면서 이 손짓을 거둬 가는데, 그 직전의 첫 움직임 하나가 여기로 새어 든다. 그대로 쓰면 넘길 때마다 비행기가 조금씩 눕는다
  if (e.pointerType === 'touch' && ++p[2] < 2) return;
  if (pts.size === 1) turnBy(-dx * k, dy * k * .7);
  else { const [a, b] = [...pts.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && l > 1) zoom(pinch / l); pinch = l; }
});
function drop(e) {
  const p = pts.get(e.pointerId); if (!pts.delete(e.pointerId)) return; pinch = 0; if (pts.size) return; canvas.classList.remove('drag');
  if (swing()) goHome(); else if (e.type === 'pointercancel' && p[4] === shot) Object.assign(aim, p[3]);   // 브라우저가 페이지를 넘기려고 거둬 간 손짓은 없었던 일로 한다
}
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, drop);
// 휠은 페이지를 넘긴다. Ctrl 을 누르고 굴리거나 터치패드에서 두 손가락을 벌리면(브라우저가 Ctrl+휠로 알려 준다) 당겨 본다
canvas.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); grab(); zoom(Math.exp(e.deltaY * (e.deltaMode ? 33 : 1) * .01)); }, { passive: false });
// 자판으로도: ← → 로 돌리고, Shift+↑↓ 로 기울이고, + − 로 당기고, Home 으로 처음 모습. ↑↓ 와 Home 은 페이지도 함께 넘긴다 (원리 장면에서 돌려 놓은 채로 Home 을 누르면, 페이지는 두고 보는 곳만 되돌린다)
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, select, textarea, button, [data-keys]')) return; const turn = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: e.shiftKey && [0, 6], ArrowDown: e.shiftKey && [0, -6] }[e.key];
  if (turn) { grab(); turnBy(...turn); } else if (e.key === '+' || e.key === '=') { grab(); zoom(.85); } else if (e.key === '-') { grab(); zoom(1 / .85); }
  else if (e.key === 'Home') { grab(); const off = Math.abs(n180(aim.az - shot.az)) + Math.abs(aim.el - shot.el) + Math.abs(aim.d - shot.d) > .1; goHome(); if (!swing() || !off) return; } else return; e.preventDefault();
});
