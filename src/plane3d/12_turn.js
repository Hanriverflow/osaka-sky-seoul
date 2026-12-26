// ---------------------------------------------------------------------
//  조종 장면: 조종간과 발판으로 작은 판 셋(에일러론·승강키·방향키)을 움직여, 비행기가 세 축 둘레로 도는 것을 본다
//  조종간은 A320 의 것처럼 움직인다: 옆으로 민 만큼 기우는 빠르기가 정해지고(가장 빠를 때 1초에 15°), 손을 놓으면 에일러론은 제자리로 가고 비행기는 기운 채로 있다
//  비행기는 기울어서 돈다. 뜨는 힘은 날개에 수직이라 함께 기울고, 그 옆으로 향한 몫이 비행기를 끌어서 갈 길이 낮은 날개 쪽으로 휜다. 방향키는 코만 조금 돌릴 뿐, 갈 길은 그대로다
// ---------------------------------------------------------------------
SCENES.turn = (() => {
  const RATE = 15, LIM = 25, UP = 10, DOWN = 8, YAW = 6, ROLLSP = 35 * D2R;   // 기우는 빠르기(°/초)와 기울기의 한계(여객기의 자동 조종이 지키는 25°), 코를 드는·숙이는·돌리는 각(°), 기울일 때 스포일러가 서는 각
  // 도는 원의 반지름(화면에는 "원 가운데까지" 로 적는다) = 빠르기² ÷ (중력 × tan 기울기). TURN 은 낮은 하늘에서 지키는 빠르기 SPEED(250노트, 시속 약 460km)로 45° 기울였을 때의 값(m). 25° 면 약 3.6km
  const SPEED = 250 * KT, TURN = SPEED ** 2 / G0, far = deg => Math.round(TURN / Math.tan(deg * D2R) / 500) / 2,   // far: 기울기(°)에서 원 가운데까지의 거리(km. 0.5km 단위)
     TIGHT = 70;   // TIGHT: 갈 길은 실제보다 이만큼 급하게 휘어 그린다 (진짜 원은 몇 km 라서 그대로 그리면 곧은 선으로 보인다)
  const OZ = ST(17.2), TOP = A320.fusH / 2 + .25, LIFT = 10, NOSE = fusAt(0)[1], NP = 36, AXIS = '#8f96ad';   // 세 축이 만나는 곳(무게 중심 어림. 네 가지 힘 장면에서 양력이 서는 자리), 화살표가 서는 등, 반듯할 때 화살표의 길이(m. 보기 좋게 정한 것), 코끝의 높이, 갈 길을 잇는 선분의 수
  const pad = $('turn-pad'), knob = $('turn-knob'), ped = $('turn-rud'), outB = $('turn-bank'), outR = $('turn-rad'), boxR = $('turn-rad-box'), say = sayer('turn-say');
  const SAY = { start: tell('조종간을 옆으로 밀어 봐. 비행기는 자동차처럼 바퀴를 꺾어서 돌지 않아.', '사이드스틱을 옆으로 움직여 보세요. 비행기는 기체를 기울여 선회합니다.'), roll: tell('갸우뚱! 한쪽 에일러론은 올라가고 반대쪽은 내려가.', '좌우 에일러론이 반대로 움직여 양력에 차이가 생기고 기체가 기웁니다(롤).'), max: tell(`여객기는 ${LIM}도쯤까지만 기울여. 시속 ${Math.round(SPEED * .36) * 10}km면 원 가운데까지 ${far(LIM)}km나 되는 큰 원을 그려.`, `여객기는 보통 ${LIM}° 안팎까지만 기울여 선회합니다. 250노트에서 선회 반지름은 약 ${far(LIM)}km, 승객이 느끼는 무게는 평소의 ${(1 / Math.cos(LIM * D2R)).toFixed(1)}배입니다.`),
    held: tell('손을 놓아도 기운 채로 있어. 기울어진 날개가 비행기를 옆으로 끌어서 크게 돌아.', '스틱을 놓아도 기울기가 유지됩니다. 기울어진 양력의 수평 성분이 비행기를 선회시킵니다.'), level: tell('다시 반듯해졌어. 옆으로 끄는 힘이 사라져서 이제 똑바로 가.', '수평으로 돌아왔습니다. 양력의 수평 성분이 사라져 직진합니다.'), pull: tell('끄덕! 승강키가 올라가면 꼬리가 눌려서 코가 들려.', '승강타가 올라가면 꼬리가 아래로 눌려 기수가 들립니다(피치).'), push: tell('밀면 승강키가 내려가서 꼬리가 들리고 코가 숙여져.', '스틱을 밀면 승강타가 내려가 꼬리가 들리고 기수가 내려갑니다.'), pedal: tell('도리도리! 방향키는 코만 살짝 돌려. 운전대가 아니야.', '방향타는 기수를 좌우로 돌립니다(요). 선회를 이끄는 것은 방향타가 아니라 기울기입니다.') };

  // 조종간: 끌거나 화살표 키를 누르고 있는 동안만 기운다. 놓으면 가운데로 돌아온다. x 오른쪽 = 오른쪽으로 기울이기, y 아래 = 당기기 (진짜 조종간과 같다)
  let pid = null, px = 0, py = 0, kx = 0, ky = 0, sx = 0, sy = 0, pedKey = false;
  const stickX = () => pid !== null ? px : kx, stickY = () => pid !== null ? py : ky, drop = () => { pid = null; px = py = 0; pad.classList.remove('held'); };
  const reach = e => { const b = pad.getBoundingClientRect(), t = knob.offsetWidth * .9; px = clamp((e.clientX - b.left - b.width / 2) / t, -1, 1); py = clamp((e.clientY - b.top - b.height / 2) / t, -1, 1); };
  pad.addEventListener('contextmenu', e => e.preventDefault());
  pad.addEventListener('pointerdown', e => { if (pid !== null || e.pointerType === 'mouse' && e.button) return; pid = e.pointerId; pad.classList.add('held'); try { pad.setPointerCapture(pid); } catch { /* 시험에서 흉내 낸 손짓은 붙잡을 수 없다 */ } reach(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === pid) reach(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === pid) drop(); });
  const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, down = new Set();   // down: 누르고 있는 키. 맞은편 두 키를 함께 누르면 나중에 누른 쪽으로 가고, 하나를 떼면 남은 쪽으로 간다
  pad.addEventListener('keydown', e => { const k = KEYS[e.key]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; down.add(e.key); if (k[0]) kx = k[0]; else ky = k[1]; });   // 위아래 키가 페이지를 넘기지 않게 막는다
  pad.addEventListener('keyup', e => { if (!KEYS[e.key] || !down.delete(e.key)) return; const on = (a, b) => down.has(a) ? KEYS[a] : KEYS[b]; if (KEYS[e.key][0]) kx = down.has('ArrowLeft') || down.has('ArrowRight') ? on('ArrowLeft', 'ArrowRight')[0] : 0; else ky = down.has('ArrowUp') || down.has('ArrowDown') ? on('ArrowUp', 'ArrowDown')[1] : 0; });
  pad.addEventListener('blur', () => { down.clear(); kx = ky = 0; });
  // 발판: 밟고 있는 동안만 돌아가 있다. 놓으면 가운데로 돌아온다. 자판으로는 화살표 키를 누르고 있는 동안 끝까지 밟는다 (change 는 키를 누를 때마다도 오므로, 그때는 키를 뗄 때까지 기다린다)
  const foot = () => { const r = +ped.value; ped.setAttribute('aria-valuetext', r ? `${r < 0 ? '왼발' : '오른발'} ${Math.round(Math.abs(r) * 100)}%` : '가운데'); }, rest = () => { ped.value = 0; foot(); };
  ped.addEventListener('input', foot); ped.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (e.metaKey || e.ctrlKey || e.altKey) return; pedKey = true; if (s) { e.preventDefault(); ped.value = s; foot(); } }); ped.addEventListener('keyup', () => { pedKey = false; rest(); }); ped.addEventListener('change', () => { if (!pedKey) rest(); });
  for (const t of ['pointerup', 'pointercancel', 'blur']) ped.addEventListener(t, () => { pedKey = false; rest(); });

  // 기울기는 이 장면이 스스로 지니는 값이다 (조종간은 기울기가 아니라 기우는 빠르기를 정한다). level: 반듯하게 단추를 눌러 저절로 수평으로 돌아가는 중
  let bank = 0, level = false, ail = 0, pit = 0, yaw = 0, mood = 'start', seenB = -1, seenR = -1;
  $('turn-level').addEventListener('click', () => { if (CALM) bank = 0; else level = true; });
  const radius = () => Math.abs(bank) >= 10 ? TURN / Math.tan(Math.abs(bank) * D2R) / 1000 : null;   // 도는 원의 반지름(km). 조금 기울었을 때는 너무 커서 적지 않는다
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), DN = V(0, -1, 0), FWD = V(0, 0, -1);

  // 세 축: 비행기 한가운데를 지나는 점선. 몸통에 붙어 함께 돈다. 앞뒤 축과 좌우 축은 설계도의 중심선처럼 비행기 위에 겹쳐 그린다
  // 위아래 축은 비행기에 가려지게 둔다 (위에서 보면 배 밑으로 나온 쪽이 몸통에 겹쳐서 헷갈린다). 등 위로 나온 쪽은 뜨는 힘 화살표와 한 줄이고, 화살표 머리 위로 조금 더 나와 있다
  const over = L => { L.m.depthTest = false; L.o.renderOrder = 2; return L; }, HALF = 3.6, RW = A320.span / 2 + 2.2, RT = LEN / 2 - OZ + 2.5, RN = LEN / 2 + OZ + 2.5;   // 굽은 화살표의 길이의 절반(m)과, 그것이 놓이는 자리: 날개 끝 밖, 꼬리 뒤, 코앞
  const axes = over(inkLines(2, AXIS, 1.4, [.9, .7], decoP)), mast = inkLines(1, AXIS, 1.4, [.9, .7], decoP);
  axes.seg(0, 0, 0, OZ - RN, 0, 0, OZ + RT); axes.seg(1, -A320.span / 2 - 1.5, 0, OZ, A320.span / 2 + 1.5, 0, OZ); axes.done(2); mast.seg(0, 0, -7, OZ, 0, TOP + LIFT + 2.6, OZ); mast.done(1);
  // 굽은 화살표 셋: 그 축 둘레로 돌 때 비행기의 끝이 그리는 호를, 그 일을 하는 판 가까이에 그린다 (뒤에서 보면 축을 감는 고리보다 이쪽이 잘 읽힌다)
  //   c 를 중심으로 반지름 R 인 원에서, e1 쪽을 가운데에 두고 e2 쪽(+로 도는 쪽)으로 HALF 만큼씩. 가만있을 때는 양 끝에 머리를 달아 "이렇게 움직인다" 를, 돌리는 동안에는 가는 쪽에만 달아 방향을 보여 준다
  //   머리의 깃은 넷이다 (둘은 호의 면 안에, 둘은 그 면에 수직으로). 호를 옆에서 비스듬히 보아도 화살표로 읽힌다
  const N = 10, HEAD = 1.3, COLD = C(AXIS), HOT = C(CORAL);
  const curl = (c, e1, e2, R) => {
    const L = over(inkLines(N + 8, AXIS, 1.5, null, decoP)), A = HALF / R, n = V().crossVectors(e1, e2), P = t => c.clone().addScaledVector(e1, R * Math.cos(t)).addScaledVector(e2, R * Math.sin(t)), H = [];
    inkPath(L, 0, Array.from({ length: N + 1 }, (_, i) => P(lerp(-A, A, i / N))));
    for (const s of [1, -1]) { const E = P(s * A), B = E.clone().addScaledVector(e2, -s * HEAD * Math.cos(A)).addScaledVector(e1, HEAD * Math.sin(A)), rad = E.clone().sub(c).normalize(); for (const [d, f] of [[rad, .45], [rad, -.45], [n, .45], [n, -.45]]) H.push(E.x, E.y, E.z, B.x + d.x * f * HEAD, B.y + d.y * f * HEAD, B.z + d.z * f * HEAD); }
    const head = (i, o) => { for (let j = 0; j < 4; j++) { const k = o + j * 6; L.seg(N + i + j, H[k], H[k + 1], H[k + 2], H[k + 3], H[k + 4], H[k + 5]); } }; let mode = NaN, a = 0;
    return { L, mid: P(0), end: P(A), far: P(-A), set(on, dir, k, dt) {   // on: 지금 이 둘레로 돌리는 중인지, dir: 도는 쪽(±1)
      const m = on ? dir : 0; if (m !== mode) { mode = m; head(0, m < 0 ? 24 : 0); if (!m) head(4, 24); L.done(m ? N + 4 : N + 8); }
      a = CALM ? +on : a + (on - a) * (1 - Math.exp(-dt * 12)); L.show(k); L.m.linewidth *= lerp(1, 2.2, a); L.m.color.copy(COLD).lerp(HOT, a);
    } };
  };
  // 오른쪽 날개 끝이 오르내리고(갸우뚱), 꼬리가 오르내리고(끄덕끄덕), 코가 좌우로 간다(도리도리). + 쪽: 오른쪽 날개가 내려감, 꼬리가 내려감(코가 들림), 코가 오른쪽으로
  const WT = wingAt(A320.wing.tip), cRoll = curl(V(0, 0, WT[2] + WT[3] / 2), X, DN, RW), cPitch = curl(V(0, 0, OZ), Z, DN, RT), cYaw = curl(V(0, NOSE, OZ), FWD, X, RN);
  const tag = (long, short) => { const n = note(long); let hot = false; return { at(p, on, k, dx, dy) { n.set(NARROW() || SIDEWAYS() ? short : long); if (on !== hot) { hot = on; n.el.classList.toggle('turn-hot', on); } n.at(p, k, dx, dy); } }; };
  const nRoll = tag(tell('갸우뚱 · 에일러론', '롤 · 에일러론'), tell('갸우뚱', '롤')), nPitch = tag(tell('끄덕끄덕 · 승강키', '피치 · 승강타'), tell('끄덕끄덕', '피치')), nYaw = tag(tell('도리도리 · 꼬리의 방향키', '요 · 방향타'), tell('도리도리', '요'));
  // 뜨는 힘: 등에 서서 날개에 수직으로. 기울면 위로 향한 몫이 여전히 무게와 같도록 1 ÷ cos 기울기 배로 길어진다 (그래야 가라앉지 않고 돈다. 25° 면 1.1배). 그 옆으로 향한 몫을 하늘색 화살표로 따로 그리고, 두 화살표의 머리를 점선으로 잇는다
  const lift = paperArrow(CORAL, .8, decoP), tug = paperArrow(SKY, .6), fall = inkLines(1, AXIS, 1.4, [.5, .4]), nLift = note(tell('뜨는 힘', '양력'), 'big'), nSide = note(tell('옆으로 끄는 힘', '수평 성분'), 'hand sky');
  for (const a of [lift, tug]) { a.fill.material.depthTest = false; a.edge.m.depthTest = false; }
  // 앞으로 갈 길: 코앞에서 시작해 수평인 면 위에 그린다. 비행기가 아니라 세상에 놓여서, 방향키로 코를 돌려도 따라 돌지 않는다
  const path = inkLines(NP, INK, 2.2, [1.5, 1.1]), tip = inkLines(2, INK, 2.2), nPath = note(tell('앞으로 갈 길', '비행 경로'), 'hand turn-ink');
  const v1 = V(), v2 = V(), root = V(), top = V(), LINES = [axes, mast, cRoll.L, cPitch.L, cYaw.L, fall, path, tip], TAGS = [nRoll, nPitch, nYaw], NOTES = [nLift, nSide, nPath];
  const hide = () => { for (const L of LINES) L.show(0); lift.put(v1, v1, 0, 0); tug.put(v1, v1, 0, 0); for (const n of TAGS) n.at(v1, false, 0); for (const n of NOTES) n.at(v1, 0); };
  // 조종간과 발판을 놓고 수평으로. 들어설 때와 나갈 때 쓴다
  const reset = () => { drop(); down.clear(); kx = ky = sx = sy = 0; knob.style.transform = ''; pedKey = false; rest(); bank = ail = pit = yaw = 0; level = false; mood = 'start'; };
  return {
    enter: reset,
    leave() { reset(); posePlane(); },
    drive(want, dt) {
      const r = +ped.value, x = stickX(), y = stickY(); if (x !== sx || y !== sy) { sx = x; sy = y; knob.style.transform = `translate(${(x * 90).toFixed(1)}%,${(y * 90).toFixed(1)}%)`; }
      // 기울기: 한계에 다가가면 저절로 느려져서 멈춘다. 더 기울지 않으면 에일러론도 제자리로 간다 (에일러론은 기울기가 바뀌는 동안에만 젖혀져 있다)
      if (Math.abs(x) > .1) level = false;
      const rate = level ? -clamp(bank * 3, -RATE, RATE) : x * RATE * clamp((LIM - bank * Math.sign(x)) / 4);
      bank = clamp(bank + rate * dt, -LIM, LIM); if (level && Math.abs(bank) < .05) { bank = 0; level = false; } ail = rate / RATE; pit = (y > 0 ? UP : DOWN) * y; yaw = YAW * r;
      // 승강키와 방향키는 기울어진 비행기 자신의 축 둘레로 돌린다. 그래서 기운 채로 당기면 코가 도는 쪽으로 따라간다
      q.setFromAxisAngle(Z, -bank * D2R).multiply(q2.setFromAxisAngle(X, pit * D2R)).multiply(q2.setFromAxisAngle(Y, -yaw * D2R)); eu.setFromQuaternion(q, 'YXZ');
      want.pitch = eu.x; want.yaw = -eu.y; want.roll = -eu.z; want.ail = ail; want.elev = y; want.rud = r; want.bob = 0;
      const deg = Math.round(Math.abs(bank)), half = radius() && far(Math.abs(bank));
      if (deg !== seenB) { seenB = deg; outB.textContent = `${deg}°`; } if (half !== seenR) { seenR = half; boxR.style.visibility = half ? '' : 'hidden'; if (half) outR.textContent = `약 ${half}km`; }
      const ax = Math.abs(x), ay = Math.abs(y), b = Math.abs(bank);
      if (ax > .15 && ax >= ay) mood = b >= LIM - 1 ? 'max' : 'roll'; else if (ay > .15) mood = y > 0 ? 'pull' : 'push'; else if (Math.abs(r) > .1) mood = 'pedal';
      else if (b > .5) { if (!level) mood = 'held'; } else if (mood === 'held' || mood === 'roll' || mood === 'max') mood = 'level';
      say(mood, SAY[mood]);
    },
    draw(w, dt) {
      if (!w) { hide(); posePlane(); return; }
      // 기울일 때는 내려가는 쪽 날개의 스포일러 2~5번도 함께 선다 (그쪽 날개의 뜨는 힘을 덜어 낸다). posePlane 은 스포일러를 모두 act.sp 대로 놓으므로, 그 넷만 여기서 다시 놓는다
      if (!act.sp) for (let i = 1; i < 5; i++) { const R = spoil[i], L = spoil[i + 5]; R.g.quaternion.setFromAxisAngle(R.ax, -R.m * Math.max(0, pose.ail) * ROLLSP); L.g.quaternion.setFromAxisAngle(L.ax, -L.m * Math.max(0, -pose.ail) * ROLLSP); }
      const k = smooth(.3, 1, w), few = NARROW() || SIDEWAYS(), r = +ped.value, rolling = Math.abs(ail) > .04, pitching = Math.abs(sy) > .05, yawing = Math.abs(r) > .02; if (!k) { hide(); return; }
      axes.show(k); mast.show(k); cRoll.set(rolling, ail > 0 ? 1 : -1, k, dt); cPitch.set(pitching, sy > 0 ? 1 : -1, k, dt); cYaw.set(yawing, r > 0 ? 1 : -1, k, dt);
      // 뜨는 힘과 그 옆으로 향한 몫. lean = 등이 옆으로 기운 정도 (sin 기울기), load = 뜨는 힘이 무게의 몇 배인지. 1° 쯤부터 옆 화살표가 나타난다 (한마디가 "옆으로 끌어서" 라고 할 때 그림도 있게)
      decoP.localToWorld(root.set(0, TOP, OZ)); decoP.localToWorld(top.set(0, TOP + 1, OZ)).sub(root); const lean = top.x, rise = top.y, load = Math.hypot(lean, rise) / Math.max(.5, rise);
      lift.put(v1.set(0, TOP, OZ), Y, LIFT * load, k); decoP.localToWorld(top.copy(lift.tip));
      const sg = lean < 0 ? -1 : 1, ks = k * smooth(.02, .06, Math.abs(lean)), kt = !few ? k : rolling || pitching || yawing ? 0 : k - ks;   // kt: 좁은 화면에서는 기울어 있거나 무엇이든 돌리는 동안, 돌리고 있지 않은 축의 이름표를 치운다 (서로 겹친다)
      nLift.at(top, k, lerp(-1, 1, smooth(.08, .3, lean)) * (few ? 40 : 50), -4);   // 이름표는 코의 반대쪽에 둔다. 오른쪽으로 기울면 화살표가 코 위로 넘어가니 오른쪽으로 옮긴다
      tug.put(root, v2.set(sg, 0, 0), LIFT * load * Math.abs(lean), ks); fall.seg(0, top.x, top.y, top.z, tug.tip.x, tug.tip.y, tug.tip.z); fall.done(1); fall.show(ks); nSide.at(tug.tip, ks, sg * (few ? 62 : 74), -14);
      const swap = lean > .1;   // 오른쪽으로 기울면 코 오른쪽은 옆으로 끄는 힘의 자리다. 도리도리 이름표를 호의 왼쪽 끝으로 옮긴다
      nRoll.at(decoP.localToWorld(v1.copy(few ? cRoll.far : cRoll.end)), rolling, rolling ? k : kt, 0, few ? -16 : 20); nPitch.at(decoP.localToWorld(v1.copy(cPitch.mid)), pitching, pitching ? k : kt, few ? 52 : 84, 0);
      nYaw.at(decoP.localToWorld(v1.copy(swap ? cYaw.far : cYaw.end)), yawing, yawing ? k : kt, swap ? (few ? -44 : -88) : few ? 52 : 88, swap ? (few ? -14 : 4) : few ? -20 : 4);
      // 갈 길: 휘는 정도는 tan 기울기를 따른다. 길이 S 만큼만 그리고 끝에 화살촉을 단다
      const S = few ? 32 : 40, kap = lean / rise * TIGHT / TURN, y0 = plane.position.y + NOSE, z0 = OZ - RN - 1.6, flat = Math.abs(kap) < 1e-6; let x = 0, z = z0;
      for (let i = 1; i <= NP; i++) { const s = S * i / NP, nx = flat ? 0 : (1 - Math.cos(kap * s)) / kap, nz = z0 - (flat ? s : Math.sin(kap * s) / kap); path.seg(i - 1, x, y0, z, nx, y0, nz); x = nx; z = nz; }
      const c = Math.cos(kap * S) * 1.8, s = Math.sin(kap * S) * 1.8; tip.seg(0, x, y0, z, x - s + c / 2, y0, z + c + s / 2); tip.seg(1, x, y0, z, x - s - c / 2, y0, z + c - s / 2);
      path.done(NP); path.show(k); tip.done(2); tip.show(k); nPath.at(v1.set(x, y0, z), k, 0, -22);
    },
    get state() { const r = +ped.value; return { x: stickX(), y: stickY(), r, bank, pitch: pit, yaw, ail, elev: stickY(), rud: r, radius: radius() }; },
  };
})();
