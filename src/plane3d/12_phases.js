// ---------------------------------------------------------------------
//  이착륙 장면: 같은 비행기가 때에 따라 날개의 모양을 바꾼다. 뜰 때 · 날아갈 때 · 내릴 때 · 땅에 닿았을 때의 네 모습을 단추로 견줘 본다
//  느리게 날아야 할 때는 슬랫과 플랩을 펴서 날개를 넓고 둥글게 만들고, 빨리 날 때는 다 접는다. 땅에 닿으면 스포일러를 세워 뜨는 힘을 버린다
//  빠르기·기수의 각·엔진이 쓰는 힘은 모두 07_aero 의 계산에서 나온다. 뜨는 힘의 화살표는 힘 장면과 같은 잣대다 (1톤에 TON m)
// ---------------------------------------------------------------------
SCENES.phases = (() => {
  const TO = takeoff(), CR = cruise(), LD = landing(), FULL = AERO.engines * AERO.thrust, GROUND = PAPER_Y + A320.axisUp, TON = .1, WL = AERO.mLD * G0, kmh = v => Math.round(v * .36) * 10;
  const CLIMB = 4, GLIDE = 3, LOW = 3, STOP = 6;   // 막 떠서 오르는 길과 내려오는 길의 기울기(°), 활주로 바로 위에 떠 있는 높이(m), 땅에 닿아서 멈출 때까지(초, 실제보다 많이 줄였다)
  // 네 때의 모습. deg = 기수를 든 각 (받음각 + 길의 기울기), path = 길의 기울기, v = 빠르기(m/s), m = 무게(kg), power = 쓰는 추력 ÷ 서 있을 때의 이륙 추력
  //   뜰 때는 엔진을 끝까지 올린 채다. 내릴 때는 3° 로 내려오는 길에서 필요한 만큼만 (항력 − 무게가 앞으로 끄는 몫), 땅에서는 레버를 다 내린다
  const PH = [
    { flap: AERO.flapTO, gear: 1, deg: TO.deg + CLIMB, path: CLIMB, y: GROUND + LOW, v: TO.vlof, m: AERO.mTO, power: 1 },
    { flap: 0, gear: 0, deg: CR.deg, path: 0, y: REST.y, v: CR.V, m: AERO.mCR, power: CR.T / FULL },
    { flap: AERO.flapLD, gear: 1, deg: LD.deg - GLIDE, path: -GLIDE, y: GROUND + LOW, v: LD.vapp, m: AERO.mLD, power: (WL / LD.LD - WL * Math.sin(GLIDE * D2R)) / FULL },
    { flap: AERO.flapLD, gear: 1, deg: 0, path: 0, y: GROUND, v: 0, m: AERO.mLD, power: AERO.engines * engineAt(0).thrust / FULL },
  ];
  const KEPT = liftCoef(0, AERO.flapLD, .2, 1) / LD.cl;   // 땅에 앉아 스포일러를 다 세웠을 때 남는 뜨는 힘 ÷ 날 때의 뜨는 힘 (코도 내려와서, 스포일러만 세운 것보다 더 준다)
  const kt = v => Math.round(v / KT), CLS = [liftCoef(TO.deg, AERO.flapTO), CR.cl, LD.cl, liftCoef(0, AERO.flapLD, 0, 1)], fCl = fact('phases-cl'), fLd = fact('phases-ld');
  const SAY = [tell(`앞에서 슬랫이 쑥, 뒤에서 플랩이 쭉! 넓고 둥근 날개라 시속 ${kmh(TO.vlof)}km쯤으로도 떠올라.`, `슬랫과 플랩을 일부만 펴 양력을 늘리되 항력은 억제합니다. 약 ${kmh(TO.vlof)}km/h(${kt(TO.vlof)}노트)에서 떠오릅니다.`), tell(`다 접고 매끈하게! 시속 ${kmh(CR.V)}km쯤으로 날아. 엔진은 뜰 때 힘의 ${Math.round(1 / PH[1].power)}분의 1만 써.`, `고양력장치를 모두 접어 항력을 줄입니다. 마하 0.78에서 필요한 추력은 이륙 때의 약 ${Math.round(1 / PH[1].power)}분의 1입니다.`),
    tell(`플랩을 끝까지 펴야 시속 ${kmh(LD.vapp)}km쯤으로 느리게 날 수 있어. 바퀴도 내려!`, `플랩을 모두 펴 실속 속도를 낮춥니다. 접근 속도는 약 ${kmh(LD.vapp)}km/h(${kt(LD.vapp)}노트)입니다.`), tell('쿵! 스포일러가 벌떡 서서 뜨는 힘을 뚝 끊어. 바퀴가 땅을 꾹 눌러야 잘 멈춰.', '접지하면 스포일러가 서서 양력을 크게 줄입니다. 무게가 바퀴에 실려야 브레이크가 제대로 듣습니다.')];
  const OUT = [tell(`시속 약 ${kmh(TO.vlof)}km`, `약 ${kmh(TO.vlof)}km/h`), tell(`시속 ${kmh(CR.V)}km · 높이 ${Math.round(CR.h / 1000)}km`, `${kmh(CR.V)}km/h · 고도 ${Math.round(CR.h / 1000)}km`), tell(`시속 약 ${kmh(LD.vapp)}km`, `약 ${kmh(LD.vapp)}km/h`), tell('멈추는 중', '감속 중')], LIFT = PH.map(p => tell(`뜨는 힘 ${Math.round(p.m / 1000)}톤`, `양력 ${Math.round(p.m / 1000)}톤`));
  const btns = [0, 1, 2, 3].map(i => $(`phases-${i}`)), out = $('phases-v'), pow = gauge('phases-power', n => tell(`뜰 때의 ${n}%`, `이륙 추력의 ${n}%`)), lif = gauge('phases-lift', n => tell(`날 때의 ${n}%`, `비행 중 양력의 ${n}%`)), say = sayer('phases-say');
  let cur = 1; const pick = i => { cur = i; btns.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); };   // cur: 지금 보는 때
  btns.forEach((b, i) => b.addEventListener('click', () => pick(i)));

  // 활주로: 가운데의 긴 줄무늬(폭 0.9m)와 오른쪽 가장자리. 뒤에서 내려다보는 구도라 활주로가 화면 위쪽으로 뻗는다. 글을 가리지 않게 토막만 그린다
  //   [줄무늬 앞, 뒤, 가장자리 앞, 뒤] (z, m). 넓은 화면에서는 왼쪽 가장자리가 글과 조작판 밑에 놓여서 오른쪽만 그린다. 좁은 화면에서는 오른쪽이 화면 밖이라 왼쪽만 그린다. 거기서는 앞뒤로 60m 만 보이므로, 줄무늬를 짧게 끊어 여러 개가 보이게 한다 (하나만 보이면 활주로로 읽히지 않는다)
  const DASH = { wide: 30, phone: 5 }, LOOP = 60, HALF = 22.5, SW = .45, RY = PAPER_Y + .02, RUN = { wide: [-125, 24, -125, -19], phone: [-42, 20, -42, 6] }, road = inkLines(36, '#8f96ad', 1.6), side = inkLines(1, '#8f96ad', 1.6);
  // 뜨는 힘: 왼쪽 날개 위에 세운 화살표. 나는 동안에는 늘 무게만큼이라 길이가 거의 같다
  const XL = 6.3, WS = wingAt(XL), LIFT_AT = V(-XL, WS[1] + up(.4) * WS[4] * WS[3], WS[2] + .4 * WS[3]), lift = paperArrow(CORAL, .8), nLift = note('', 'big');
  lift.fill.material.depthTest = false; lift.edge.m.depthTest = false;
  // 펴진 조각에 산호색을 엷게 입힌다 (부품을 고를 때와 같은 색). 흰 날개 위의 흰 조각이라 그냥은 잘 안 보인다
  //   모델은 건드리지 않는다. 같은 모양을 한 겹 덧그리고, 그 조각이 놓인 자리(matrixWorld)를 그대로 따라가게 한다
  const meshOf = g => { let m; g.traverse(o => { m ||= o.isMesh && o; }); return m; }, wash = () => new THREE.MeshBasicMaterial({ color: CORAL, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const glow = (parts, mat) => parts.map(f => { const o = meshOf(f.g), t = asDeco(new THREE.Mesh(o.geometry, mat)); t.matrixAutoUpdate = false; t.matrix = o.matrixWorld; t.renderOrder = 2; t.visible = false; deco.add(t); return t; });
  const hotM = wash(), hotSpM = wash(), hot = glow([...slats, ...flaps], hotM), hotSp = glow(spoil, hotSpM), tint = (L, m, w) => { if (L[0].visible !== w > .01) for (const t of L) t.visible = w > .01; m.opacity = .5 * w; };
  // 이름표: 방금 움직인 조각에 핀을 꽂고 그 끝에 이름을 단다
  //   d = 핀이 뻗는 쪽(m), ox·oy = 핀 끝에서 글자를 비키는 거리(px), wide·phone = 넓은 화면과 좁은 화면에서 이름표가 나오는 때, moved = 그 조각이 움직인 정도
  const mid = g => { const o = meshOf(g); o.geometry.computeBoundingBox(); return [o, o.geometry.boundingBox.getCenter(V())]; }, spread = () => smooth(.05, .25, pose.flap), stood = () => smooth(.1, .6, pose.sp);
  const tag = (text, [o, c], d, ox, oy, wide, phone, moved) => ({ n: note(text), o, c, d: V(...d), ox, oy, wide, phone, moved, w: 0 });
  const TAGS = [
    tag('슬랫', mid(slats[7].g), [-.3, 2.2, 0], 0, -13, [1, 0, 1, 0], [1, 0, 0, 0], spread),
    tag('플랩', mid(flaps[3].g), [0, -1.8, .6], 0, 13, [1, 0, 1, 0], [1, 0, 1, 0], spread),
    tag('스포일러', mid(spoil[8].g), [0, 2.4, 0], 0, -13, [0, 0, 0, 1], [0, 0, 0, 1], stood),
    tag(tell('바퀴', '착륙장치'), [wheels[0], V()], [.4, -1.4, 1.2], 0, 13, [1, 0, 1, 1], [0, 0, 1, 1], () => smooth(.6, 1, pose.gear)),
  ];
  const pins = inkLines(TAGS.length, INK, 1.2), dots = inkDots(TAGS.length, 6); pins.m.depthTest = dots.m.depthTest = false; for (let i = 0; i < TAGS.length; i++) dots.col.set([.133, .188, .353], i * 3);
  // 부품은 실제처럼 천천히 움직인다: 플랩과 슬랫은 끝에서 끝까지 2초, 바퀴는 1.5초, 스포일러는 0.5초. 그 값을 자세(want)에 적는다
  let flap = 0, gear = 0, sp = 0, roll = 0, run = 0, rw = 0, tons = AERO.mCR / 1000, path = 0, fast = 1, power = PH[1].power, shown = '', step = 0, e = 1;
  const to = (a, b, sec) => CALM ? b : a + clamp(b - a, -step / sec, step / sec), ease = (a, b) => Math.abs(b - a) < .003 ? b : a + (b - a) * e, v1 = V(), v2 = V();
  return {
    enter() { pick(1); flap = pose.flap; gear = pose.gear; sp = pose.sp; },
    drive(want, dt) {
      const i = cur, p = PH[i]; step = dt; gear = to(gear, p.gear, 1.5); flap = to(flap, p.flap, 2);
      const down = i < 3 || gear > .99, q = down ? p : PH[2];   // 바퀴가 다 나와야 땅에 앉는다. 그때까지는 내려오던 모습으로 기다린다
      sp = to(sp, i === 3 && down && pose.y < GROUND + .1 ? 1 : 0, .5);   // 스포일러는 바퀴가 땅에 닿은 다음에 선다
      // 활주로가 흘러가는 빠르기. 땅에 닿아 스포일러가 서면 고르게 느려져서 STOP 초 뒤에 멈춘다
      roll = i < 3 ? p.v : sp > 0 ? Math.max(0, Math.min(roll, LD.vapp) - LD.vapp * dt / STOP) : LD.vapp; if (!CALM) run = (run + roll * .5 * dt) % LOOP;
      want.y = q.y; want.pitch = q.deg * D2R; want.gear = gear; want.flap = flap; want.sp = sp; want.bob = i === 1 ? 1 : 0; want.fan = 2.6 * Math.max(ENGINE.idle, Math.sqrt(p.power));
    },
    draw(w, dt) {
      const i = cur, p = PH[i], k = smooth(.3, 1, w), narrow = NARROW(), R = narrow ? RUN.phone : RUN.wide, D = narrow ? DASH.phone : DASH.wide;   // LOOP 는 두 줄무늬 간격(D 의 두 배)의 배수라서, run 이 되감겨도 이어져 보인다
      e = CALM ? 1 : 1 - Math.exp(-dt * 6);
      rw = ease(rw, i === 1 ? 0 : 1); road.show(k * rw); side.show(k * rw);
      let n = 0; for (let z = R[0] - D + ((run - R[0] + D) % (2 * D) + 2 * D) % (2 * D); z < R[1]; z += 2 * D) { const a = Math.max(z, R[0]), b = Math.min(z + D, R[1]); if (b > a) { road.seg(n++, -SW, RY, a, -SW, RY, b); road.seg(n++, SW, RY, a, SW, RY, b); road.seg(n++, -SW, RY, a, SW, RY, a); road.seg(n++, -SW, RY, b, SW, RY, b); } } road.done(n);
      const ex = narrow ? -HALF : HALF; side.seg(0, ex, RY, R[2], ex, RY, R[3]); side.done(1);
      // 뜨는 힘은 날아가는 길에 직각이다. 오르내리는 길에서는 무게 × cos(기울기) 만큼
      //   땅에서는 스포일러가 버린 만큼 뚝 줄고, 느려질수록 (빠르기의 제곱으로) 더 줄어서 멈추면 없다. 가만히 보여 줄 때는 스포일러가 막 선 순간에 머문다
      tons = ease(tons, p.m / 1000 * Math.cos(p.path * D2R)); path = ease(path, p.path); fast = ease(fast, i === 3 && !CALM ? Math.min(1, roll / LD.vapp) ** 2 : 1);
      const kept = lerp(1, KEPT, pose.sp) * fast, g = path * D2R, len = tons * kept * TON;
      decoP.localToWorld(v1.copy(LIFT_AT)); lift.put(v1, v2.set(0, Math.cos(g), Math.sin(g)), len, k); nLift.set(pose.sp > .3 ? tell('뜨는 힘이 뚝!', '양력 급감') : LIFT[Math.min(i, 2)]);
      nLift.at(v1.addScaledVector(v2, Math.max(len, tons * KEPT * TON)), k, -22, -20);   // 화살표가 다 줄어들어도 이름표는 제자리에 둔다
      tint(hot, hotM, k * spread()); tint(hotSp, hotSpM, k * stood());
      TAGS[3].n.set(pose.sp > .5 ? tell('바퀴가 땅을 꾹', '바퀴에 하중') : tell('바퀴', '착륙장치')); n = 0;
      for (const t of TAGS) {
        t.w = ease(t.w, (narrow ? t.phone : t.wide)[i] * t.moved()); t.o.localToWorld(v1.copy(t.c)); v2.copy(v1).addScaledVector(t.d, t.w); t.n.at(v2, k * t.w, t.ox, t.oy);
        if (k * t.w > .02) { pins.seg(n, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z); v1.toArray(dots.pos, n++ * 3); }
      }
      pins.done(n); pins.show(k); dots.done(n); dots.show(k);
      // 땅에 닿아 스포일러가 서기 전까지는 내려오는 중의 말을 한다
      const air = i === 3 && pose.sp < .05, now = air ? 2 : i; say(now, SAY[now]); fCl(CLS[now].toFixed(2)); fLd(now === 3 ? '–' : (CLS[now] / dragCoef(CLS[now], PH[now].flap, PH[now].gear)).toFixed(1)); const t = air || i < 3 || CALM || roll > 0 ? OUT[now] : tell('멈췄어!', '정지'); if (t !== shown) out.textContent = shown = t;
      power = ease(power, p.power); pow(power); lif(kept);
      if (!w) { rw = 0; fast = 1; path = 0; tons = PH[1].m / 1000; power = PH[1].power; for (const t of TAGS) t.w = 0; pow(power); lif(1); }   // 다 사라졌으면 처음(날아갈 때)으로 돌려 둔다. 다시 왔을 때 지난번 값에서 옮겨 오지 않게
    },
    // 단추가 가리키는 모습 (다 움직이고 난 뒤의 값). pitch 는 도, y 는 m, power 는 0..1, lift 는 스포일러가 남기는 뜨는 힘의 몫
    get state() { const i = cur, p = PH[i]; return { phase: i, flap: p.flap, gear: p.gear, sp: +(i === 3), pitch: p.deg, y: p.y, kmh: kmh(p.v), power: p.power, lift: i === 3 ? KEPT : 1 }; },
  };
})();
