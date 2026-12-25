// ---------------------------------------------------------------------
//  네 가지 힘 장면: 활주로에 선 비행기에 걸리는 양력·중력·추력·항력을 종이 화살표로 보여 준다
//  빠르기를 올리면 양력이 빠르기의 제곱으로 커진다. 기수를 드는 속도를 넘으면 코를 들고, 양력이 무게와 같아지는 순간 바퀴가 땅을 떠난다
//  힘은 모두 07_aero 의 계산에서 나온다. 화살표의 길이는 네 힘이 같은 잣대다 (1톤에 TON m). 다만 12톤에 못 미치는 힘은 눈에 보이게 조금 길게 그린다 (arrowLen). 그래도 힘이 클수록 늘 더 길다. 그래서 미는 힘이 무게의 3분의 1뿐이라는 것, 들어 올리는 것은 날개라는 것이 그림에서 보인다
// ---------------------------------------------------------------------
SCENES.forces = (() => {
  const T = takeoff(), W = AERO.mTO * G0, FLAP = AERO.flapTO, GROUND = PAPER_Y + A320.axisUp, TON = .1, VMAX = 320 / 3.6, toTon = f => f / G0 / 1000, tons = f => toTon(f) < .5 ? tell('조금', '0.5톤 미만') : `${toTon(f).toFixed(0)}톤`;
  const arrowLen = f => { const t = toTon(f); return t < .05 ? 0 : t < 12 ? .6 + t * TON / 2 : t * TON; };   // 12톤에서 제 잣대와 만난다. 0.05톤이 안 되면 그리지 않는다
  const WZ = -ST(A320.noseGear + A320.wheelbase);   // 뒷바퀴가 비행기 한가운데보다 앞에 있는 거리. 코를 들 때 뒷바퀴가 땅에 붙어 있게 하는 데 쓴다
  const input = $('forces-v'), out = $('forces-v-out'), say = sayer('forces-say'), go = $('forces-go'), bar = gauge('forces-lift', n => tell(`뜨는 힘 무게의 ${n}%`, `양력은 무게의 ${n}%`)), barT = $('forces-lift-t'); let barWas = ''; const GO = tell('출발!', '이륙 활주 시작'); const fDeg = fact('forces-deg'), fCl = fact('forces-cl'), fLd = fact('forces-ld');
  $('forces-w').textContent = `무게 ${toTon(W).toFixed(0)}톤`;
  const A = { lift: paperArrow(CORAL, 1), weight: paperArrow('#3d4b7a', 1), thrust: paperArrow(GOLD, 1), drag: paperArrow(SKY, 1) }, N = { lift: note('', 'big'), weight: note('', 'big'), thrust: note('', 'big'), drag: note('', 'big') };
  for (const a of Object.values(A)) { a.fill.material.depthTest = false; a.edge.m.depthTest = false; }   // 화살표는 비행기에 가리지 않고 늘 위에 보인다
  // 활주로: 가운데 점선과 양쪽 가장자리. 달리는 만큼 점선이 뒤로 흘러간다
  const DASH = 30, GAP = 30, HALF = 22.5, road = inkLines(16, '#8f96ad', 2.2), sides = inkLines(2, '#8f96ad', 1.6); let run = 0, auto = false, v = 0;
  for (const [i, x] of [[0, -HALF], [1, HALF]]) sides.seg(i, x, PAPER_Y + .02, -400, x, PAPER_Y + .02, 400); sides.done(2);
  // 빠르기 v(m/s) 에서의 모습. 뜨는 빠르기는 시속 280.2km 라서, 막대를 280 에 놓아도 뜬 것으로 친다 (0.1 만큼 봐준다)
  // 땅에서는 기수를 드는 속도(vr)부터 바퀴가 떠나는 속도(vlof)까지 코를 든다
  // 뜬 뒤에는 빠를수록 가파르게 오르고(오르는 각 g), 양력은 무게 × cos g 로 맞춰진다. 그 양력을 내는 받음각을 거꾸로 구해 기수의 각을 정한다
  function at(v) {
    const air = v > T.vlof - .1, g = air ? 7 * smooth(T.vlof, T.vlof + 9, v) : 0, h = air ? 5.5 * Math.max(0, v - T.vlof) / (VMAX - T.vlof) : 0, gear = 1 - smooth(1.5, 4.5, h);
    const deg = air ? alphaFor(W * Math.cos(g * D2R) / airForce(1.225, v, 1), FLAP) : T.deg * clamp((v - T.vr) / (T.vlof - T.vr)), cl = liftCoef(deg, FLAP);
    return { air, g, h, gear, deg, pitch: deg + g, L: airForce(1.225, v, cl), D: airForce(1.225, v, dragCoef(cl, FLAP, gear)), T: thrustMax(v, 0), turning: !air && v >= T.vr };
  }
  // quiet: 스스로 달리는 동안. 화면 낭독기에 빠르기를 매 장 읽어 주지 않는다 (한마디가 묻힌다)
  const set = (kmh, quiet) => { input.value = kmh; out.textContent = tell(`시속 ${Math.round(kmh)}km`, `${Math.round(kmh)}km/h`); if (!quiet) input.setAttribute('aria-valuetext', `시속 ${Math.round(kmh)}킬로미터`); };
  input.addEventListener('input', () => { auto = false; go.textContent = GO; set(+input.value); });
  go.addEventListener('click', () => {
    if (CALM) { const up = +input.value / 3.6 < T.vlof; set(up ? Math.ceil(T.vlof * 3.6 / 2 + 6) * 2 : 0); go.textContent = up ? tell('처음으로', '처음으로') : GO; return; }   // 움직임을 줄인 화면: 달리는 대신, 서 있는 모습과 막 떠오른 모습을 오간다
    auto = !auto || v >= VMAX * .98; if (auto) { set(0); v = 0; } else set(v * 3.6); go.textContent = auto ? tell('멈춰!', '정지') : GO;
  });
  // 스스로 달릴 때 시간을 몇 배로 돌릴지. 지켜보기 좋게 세 배로 빨리 돌리되, 한마디가 바뀌는 대목에서는 읽을 틈이 나게 늦춘다 (한마디마다 2.5초 넘게, 모두 20초 안쪽)
  const pace = s => s.air ? (v < T.vlof + 4 ? .7 : 2) : s.turning ? 1 : v > T.vr * .8 ? 1.6 : 3;
  const b3f = V(), dir = V(), tip = V();
  return {
    enter() { set(0); auto = false; go.textContent = GO; },
    leave() { auto = false; },
    drive(want, dt) {
      // 스스로 달리는 동안에는 막대에서 읽지 않는다. 막대는 2km 단위로만 움직여서, 한 장에 그보다 조금씩 느는 빠르기를 되읽으면 제자리에 멈춘다
      if (!auto) v = +input.value / 3.6;
      // 출발! 을 누르면 실제 힘으로 빨라진다: (추력 − 항력 − 바퀴의 마찰) ÷ 무게. 빠르게 돌리는 정도는 pace 에서 정한다
      if (auto) { const s = at(v); v = Math.min(VMAX, v + (s.T - s.D - AERO.mu * Math.max(0, W - s.L)) / AERO.mTO * dt * pace(s)); set(v * 3.6, v < VMAX); if (v >= VMAX) { auto = false; go.textContent = tell('다시!', '다시'); } }
      const s = at(v), th = s.pitch * D2R; if (!CALM) run = (run + v * .5 * dt) % (DASH + GAP);
      want.y = GROUND + s.h - (s.air ? 0 : WZ * Math.sin(th) + A320.axisUp * (1 - Math.cos(th))); want.pitch = th; want.gear = s.gear; want.flap = FLAP; want.bob = 0; want.fan = 2.6; want.elev = s.turning ? .7 : s.air ? .15 : 0;
    },
    draw(w) {
      road.show(w); sides.show(w); for (let i = 0; i < 16; i++) { const z = (i - 8) * (DASH + GAP) + run; road.seg(i, 0, PAPER_Y + .02, z, 0, PAPER_Y + .02, z + DASH); } road.done(16);
      // 화살표를 놓는다. 작은 화면에서는 미는 힘의 이름이 코를 가리지 않게 화살표 아래에 단다
      const few = NARROW() || SIDEWAYS(), s = at(v), g = s.g * D2R, th = pose.pitch, k = smooth(.3, 1, w), put = (id, x, y, z, dx, dy, dz, f, text, nx, ny) => {
        const len = arrowLen(f); decoP.localToWorld(b3f.set(x, y, z)); A[id].put(b3f, dir.set(dx, dy, dz), len, k); N[id].set(text); N[id].at(tip.copy(A[id].tip), len ? k : 0, nx, ny);
      };
      put('lift', 0, A320.fusH / 2 + .3, ST(17.2), 0, Math.cos(g), Math.sin(g), s.L, tell(`뜨는 힘 ${tons(s.L)}`, `양력 ${tons(s.L)}`), 0, -20);
      put('weight', 0, -A320.fusH / 2 - .3, ST(17.2), 0, -1, 0, W, tell(`무게 ${tons(W)}`, `중력 ${tons(W)}`), 0, 20);
      put('thrust', -A320.engX, A320.engClear - A320.axisUp + 1.33, ST(A320.engFront) - .4, 0, Math.sin(th), -Math.cos(th), s.T, tell(`미는 힘 ${tons(s.T)}`, `추력 ${tons(s.T)}`), few ? -26 : -50, few ? 24 : -18);
      put('drag', 0, 1.2, ST(A320.len) + .4, 0, -Math.sin(g), Math.cos(g), s.D, tell(`막는 힘 ${tons(s.D)}`, `항력 ${tons(s.D)}`), 50, -18);
      bar(s.L / W); fDeg(`${s.deg.toFixed(1)}°`); fCl(liftCoef(s.deg, FLAP).toFixed(2)); fLd(v < 1 ? '–' : (s.L / s.D).toFixed(1)); const t = tell(`뜨는 힘 ${toTon(s.L).toFixed(0)}톤`, `양력 ${toTon(s.L).toFixed(0)}톤`); if (t !== barWas) barT.textContent = barWas = t;
      const m = v < .5 ? 0 : s.air ? (v > T.vlof + 4 ? 5 : 4) : s.turning ? 3 : v > T.vr * .8 ? 2 : 1;
      say(m, [tell('서 있을 땐 뜨는 힘이 하나도 없어. 날개를 스치는 공기가 없으니까.', '정지 상태에서는 날개를 지나는 공기가 없어 양력이 0입니다.'), tell('엔진이 힘껏 밀어. 빨라질수록 뜨는 힘이 쑥쑥 커져. 두 배 빨라지면 네 배나!', '양력은 속도의 제곱에 비례합니다. 속도가 2배가 되면 양력은 4배가 됩니다.'), tell('이렇게 빨라도 뜨는 힘은 무게의 절반도 안 돼. 달리기만 해서는 못 떠.', '이 속도에서도 양력은 무게의 절반이 안 됩니다. 받음각이 작기 때문입니다.'), tell('코를 든다! 날개를 세우니까 공기를 더 세게 아래로 밀어. 뜨는 힘이 훌쩍 커져.', '기수를 들어(로테이션) 받음각을 키웁니다. 같은 속도에서도 양력이 크게 늘어납니다.'),
        tell(`떴다! 뜨는 힘이 무게와 같아졌어. 시속 ${Math.round(T.vlof * .36) * 10}km쯤, 고속 열차만큼 빨라야 해.`, `양력이 무게와 같아져 이륙했습니다. 약 ${Math.round(T.vlof * 3.6)}km/h, ${Math.round(T.vlof / KT)}노트입니다.`), tell('엔진이 민 힘은 무게의 3분의 1쯤이야. 이 무거운 비행기를 들어 올린 건 날개야!', '추력은 무게의 3분의 1 정도입니다. 기체를 들어 올리는 것은 엔진이 아니라 날개입니다.')][m]);
    },
    at, T, get state() { const s = at(v); return { v, air: s.air, lift: s.L, weight: W, thrust: s.T, drag: s.D, pitch: s.pitch, h: s.h }; },
  };
})();
