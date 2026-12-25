// ---------------------------------------------------------------------
//  날개 장면: 왼쪽 날개를 잘라 단면을 보고, 그 둘레로 흐르는 공기를 계산해서(07_aero) 잉크 선으로 그린다
//  받음각을 바꾸면 비행기가 그만큼 코를 들고, 흐름을 다시 푼다. 너무 세우면 흐름이 윗면에서 떨어져 나간다 (실속)
// ---------------------------------------------------------------------
SCENES.wing = (() => {
  const XS = 9.6, S = wingAt(XS), C = S[3], T = S[4] * .9945, X0 = -XS + .02;   // 자르는 자리(몸통 중심에서 m), 그 단면 [x, y, 앞전 z, 시위, 두께비], 덧그림을 놓는 면
  const NL = HQ ? 7 : 5, DH = HQ ? .1 : .14, FINE = HQ ? .03 : .04; let UP = .85, DOWN = 2.3;   // 흐름선은 위아래로 NL 줄씩, 간격 DH, 한 토막의 길이 FINE. 앞전 앞 UP 에서 뒤 DOWN 까지 그린다 (시위의 배수. 좁은 화면에서는 줄인다)
  const fb = flowBody(foilLoop(T, HQ ? 40 : 30)), at = (x, y, o) => o.set(X0, S[1] + y * C, S[2] + x * C);   // 단면 좌표(시위의 배수) → 몸통 좌표(m)
  const input = $('wing-aoa'), out = $('wing-aoa-out'), barEl = $('wing-lift'), bar = gauge('wing-lift', n => tell(`가장 클 때의 ${n}%`, `최대 양력의 ${n}%`)), say = sayer('wing-say'), fCl = fact('wing-cl'), fFlow = fact('wing-flow');
  // 날개를 자르는 면. 비행기의 재질에만 걸어서, 그 위에 얹는 덧그림은 잘리지 않게 한다. 쓰지 않을 때는 아주 멀리 둔다 (면을 넣었다 뺐다 하면 그때마다 셰이더를 다시 만들어서 화면이 멈칫한다)
  const cut = new THREE.Plane(V(1, 0, 0), 1e4); renderer.localClippingEnabled = true;
  { const seen = new Set(); body.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); m.clippingPlanes ||= [cut]; } }); }
  // 자른 면: 빗금을 친 단면과 그 테두리
  const loop = foilLoop(T, 40).slice(0, -1), hatch = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, 32, 32); g.strokeStyle = 'rgba(34,48,90,.38)'; g.lineWidth = 2; for (const o of [-32, 0, 32]) { g.beginPath(); g.moveTo(o, 32); g.lineTo(o + 32, 0); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const cap = (() => { const p = [], uv = [], v = V(); for (const [x, y] of loop) { at(x, y, v); p.push(v.x - .01, v.y, v.z); uv.push(x * C / .2, y * C / .2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(THREE.ShapeUtils.triangulateShape(loop.map(q => V2(...q)), []).flat()); return asDeco(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: hatch, side: THREE.DoubleSide }))); })(); decoP.add(cap);
  // 단면 뒤에 세운 반투명한 종이 한 장. 뒤에 있는 비행기를 흐리게 가려서, 그 위에 그린 흐름선이 또렷이 보이게 한다. 받음각을 키워 기수가 글 쪽으로 올라와도 글을 읽을 수 있다
  const sheet = paperSheet(90, 50); sheet.rotation.y = -Math.PI / 2; sheet.position.set(X0 + .02, S[1], S[2] + C / 2); decoP.add(sheet);
  const rim = inkLines(loop.length, INK, 2.2, null, decoP); inkPath(rim, 0, loop.map(([x, y]) => at(x, y, V())), true); rim.done();
  const lines = inkLines(NL * 2 * Math.ceil((UP + DOWN + 1.2) / FINE) + 40, '#5d688c', 1.3, null, decoP), bound = inkLines(800, CORAL, 1.6, [.12, .1], decoP), curls = inkLines(16 * 9, CORAL, 1.3, null, decoP), dots = inkDots(NL * 2 * 8, HQ ? 6 : 5, decoP);
  // bound 는 흐름선 둘을 촘촘히(DS 의 절반으로) 긋는다. 흐름선 하나는 많아야 400 토막이다 (07_aero 의 flowLine). 자리가 모자라면 점선이 화면 끝까지 가지 못하고 끊긴다
  const lift = paperArrow(CORAL, .34, decoP), push = paperArrow(SKY, .34, decoP), nLift = note(tell('날개는 위로', '양력'), 'hand'), nPush = note(tell('공기는 아래로', '내리흐름'), 'hand sky'), nStall = note(tell('공기가 떨어져 나가', '흐름 박리'), 'hand');
  let deg = NaN, flow = null, L = [], hi = null, lo2 = null, tau = 0, solved = -1e9, cost = 0, coarse = false, narrow = null; const v1 = V(), v2 = V(), r = rng(7), EDDY = Array.from({ length: 16 }, () => [r(), .18 + r() * .64, r() * 6.28, r() < .5 ? 1 : -1, .6 + r() * .4]);
  const show = () => { out.textContent = `${(+input.value).toFixed(0)}°`; input.setAttribute('aria-valuetext', +input.value < 0 ? tell(`앞을 ${-input.value}도 숙임`, `받음각 ${input.value}도`) : tell(`날개를 ${+input.value}도 세움`, `받음각 ${+input.value}도`)); }; input.addEventListener('input', show);
  // 한마디는 막대의 자리마다 정해 둔다. 그래야 어느 쪽에서 왔든 같은 자리에서는 같은 말을 한다
  //   0 눌림, 1 거의 못 밂, 2 세울수록 커짐, 3 가장 큼 (가장 큰 값의 98% 를 넘는 자리), 4 실속 (가장 큰 자리를 지나침)
  const SAY = [tell('앞을 숙이면 거꾸로야. 공기를 위로 밀어서, 날개는 아래로 눌려.', '받음각이 더 작아지면 공기를 위로 꺾게 되어 양력이 아래로 향합니다.'), tell('날개를 눕히면 공기를 거의 못 밀어. 뜨는 힘도 조금뿐이야.', '받음각이 0° 부근이면 공기를 거의 꺾지 못해 양력이 작습니다.'), tell('날개를 세울수록 공기를 더 세게 아래로 밀어. 뜨는 힘도 커져!', '실속 전까지 양력은 받음각에 거의 비례해 커집니다. 윗면의 압력이 그만큼 낮아집니다.'), tell('딱 좋아! 이만큼 세웠을 때 뜨는 힘이 가장 커.', '최대 양력에 이르는 받음각입니다. 여기서 더 들면 양력이 줄기 시작합니다.'), tell('너무 세웠어! 공기가 날개 등에서 떨어져 나가서 뜨는 힘이 뚝 줄어. 이게 실속이야.', '윗면의 흐름이 떨어져 나가 양력이 급히 줄고 항력이 커집니다. 이것이 실속입니다.')];
  const STOPS = Array.from({ length: input.max - input.min + 1 }, (_, i) => foilFlow(fb, +input.min + i).cl), BEST = Math.max(...STOPS), KIND = STOPS.map((cl, i) => cl < -.05 ? 0 : +input.min + i < 1 ? 1 : cl > .98 * BEST ? 3 : i > STOPS.indexOf(BEST) ? 4 : 2);
  // 흐름을 푼다. 앞전에서 위아래로 갈라지는 흐름선을 거슬러 올라가 그 높이(h0)를 찾고, 그 위아래로 같은 간격을 두고 흐름선을 띄운다
  // rough: 막대를 움직이는 동안. 흐름선을 두 배 성기게 이어서 시간을 반으로 줄인다. 멈추면 제대로 다시 푼다
  function solve(d, rough) {
    const DS = rough ? FINE * 2 : FINE;
    if (narrow !== NARROW()) { narrow = NARROW(); UP = narrow ? .7 : .62; DOWN = narrow ? 1.5 : 2.3; }
    deg = d; const s = flow = foilFlow(fb, d), ca = s.ca, sa = s.sa, i = flowSurface(s).stag, far = -UP, end = ca + DOWN, v = V(), w = V();
    const back = flowLine(s, fb.x[i] - (fb.ty[i - 1] + fb.ty[i]) * .006, fb.y[i] + (fb.tx[i - 1] + fb.tx[i]) * .006, DS, UP, -1), n = back.length, h0 = back[n - 2] * ca - back[n - 3] * sa;
    L = []; for (let j = 0; j < NL; j++) for (const m of [1, -1]) { const h = h0 + m * (j + .5) * DH; L.push(flowLine(s, far * ca - h * sa, far * sa + h * ca, DS, end)); }
    let k = 0; for (const P of L) for (let q = 3; q < P.length; q += 3) { at(P[q - 3], P[q - 2], v); at(P[q], P[q + 1], w); lines.seg(k++, v.x, v.y, v.z, w.x, w.y, w.z); } lines.done(k);
    // 떨어져 나간 자리의 둘레: 윗면에서 흐름이 떠나는 점과 뒷전 아래를 스쳐 가는 두 흐름선. 그 사이가 흐트러진 공기다
    hi = lo2 = null; k = 0;
    if (s.wake > .02) {
      const xs = Math.max(s.f, .03), e = 1e-3, dy = (up(xs + e) - up(xs - e)) * T / (2 * e), dl = Math.hypot(1, dy); hi = flowLine(s, xs - dy / dl * .01, up(xs) * T + .01 / dl, DS / 2, end); const under = flowLine(s, .97, lo(.97) * T - .01, DS / 2, end);
      lo2 = []; for (let j = 0; j <= 20; j++) { const c = lerp(xs, 1, j / 20); lo2.push(c, up(c) * T, 0); } for (let q = 0; q < under.length; q += 3) if (under[q] * ca + under[q + 1] * sa > ca + .02) lo2.push(under[q], under[q + 1], 0);
      for (const P of [hi, under]) for (let q = 3; q < P.length; q += 3) { at(P[q - 3], P[q - 2], v); at(P[q], P[q + 1], w); bound.seg(k++, v.x, v.y, v.z, w.x, w.y, w.z); }
    }
    bound.done(k);
    bar(s.cl / BEST); fCl(s.cl.toFixed(2)); fFlow(s.f < .95 ? '박리' : '부착'); barEl.classList.toggle('bad', s.f < .6);
  }
  // 굽은 선 P 에서, 바람 방향으로 잰 자리가 x 인 점을 찾는다
  const along = (P, x, o) => { const ca = flow.ca, sa = flow.sa; let q = 3; while (q < P.length - 3 && P[q] * ca + P[q + 1] * sa < x) q += 3; const a = P[q - 3] * ca + P[q - 2] * sa, b = P[q] * ca + P[q + 1] * sa, f = clamp((x - a) / (b - a || 1)); return o.set(lerp(P[q - 3], P[q], f), lerp(P[q - 2], P[q + 1], f)); }, p2 = V2(), q2 = V2();
  return {
    enter() { input.value = 5; show(); },
    drive(want) { want.pitch = +input.value * D2R; want.bob = 0; },
    draw(w, dt, now) {
      const c = w > 0 ? lerp(19.5, XS, smooth(0, .55, w)) : 1e4, k = smooth(.55, 1, w);
      a3.set(1, 0, 0).transformDirection(body.matrixWorld); cut.setFromNormalAndCoplanarPoint(a3, body.localToWorld(b3.set(-c, 0, 0)));
      cap.visible = sheet.visible = k > 0; sheet.material.opacity = .9 * k; rim.show(k); lines.show(k); dots.show(k); if (!k) { for (const o of [bound, curls]) o.show(0); for (const a of [lift, push]) a.put(v1, v1, 0, 0); for (const n of [nLift, nPush, nStall]) n.at(v1, 0); return; }
      // 흐름을 다시 푸는 데는 시간이 든다. 기수가 움직이는 동안에는 띄엄띄엄 성기게 풀고 (푸는 데 걸린 시간의 네 배는 쉰다), 멈추면 막대가 가리키는 각도로 한 번 더 제대로 푼다
      const d = pose.pitch * R2D, to = +input.value, still = Math.abs(d - to) < .02;
      if (!flow || narrow !== NARROW() || (still ? coarse || deg !== to : Math.abs(d - deg) > .3 && now - solved > Math.max(HQ ? 45 : 90, cost * 4))) { const t0 = performance.now(); solved = now; coarse = !still; solve(still ? to : d, coarse); cost = performance.now() - t0; }
      if (Math.abs(d - to) < 1.5) { const m = KIND[to - input.min]; say(m, SAY[m]); }   // 그림이 거의 다 왔을 때 말한다
      const s = flow, ca = s.ca, sa = s.sa, wk = k * smooth(.02, .1, s.wake); if (!CALM) tau += dt * .7;
      // 같은 때에 나란히 떠난 공기 알갱이들. 날개 위를 지나는 것이 훨씬 앞서 간다
      let n = 0; for (const P of L) { const end = P[P.length - 1]; let q = 3; for (let a = tau % .6; a < end && n < dots.n; a += .6) { while (q < P.length - 3 && P[q + 2] < a) q += 3; const f = clamp((a - P[q - 1]) / (P[q + 2] - P[q - 1] || 1)); at(lerp(P[q - 3], P[q], f), lerp(P[q - 2], P[q + 1], f), v1).toArray(dots.pos, n * 3); dots.col[n * 3] = .133; dots.col[n * 3 + 1] = .188; dots.col[n * 3 + 2] = .353; n++; } } dots.done(n);
      // 흐트러진 공기: 떨어져 나간 자리에서 맴도는 작은 소용돌이 (이것은 계산이 아니라 그려 넣은 것)
      bound.show(wk); n = 0;
      if (hi && wk > 0) { const x0 = Math.max(s.f, .03) * ca + up(Math.max(s.f, .03)) * T * sa + .06, x1 = ca + DOWN - .1;
        for (const [ph, lat, a0, dir, sz] of EDDY) { const f = (ph + tau * .16) % 1, x = lerp(x0, x1, f); along(hi, x, p2); along(lo2, x, q2); const th = p2.distanceTo(q2), rr = clamp(th * .3 * sz, .012, .085) * Math.sin(f * Math.PI) ** .5, cx = lerp(q2.x, p2.x, lat), cy = lerp(q2.y, p2.y, lat);
          for (let j = 0; j < 9; j++) { const a = a0 + dir * (tau * 2.2 + j * .62), b = a + dir * .62, r0 = rr * (1 - j / 11), r1 = rr * (1 - (j + 1) / 11); at(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, v1); at(cx + Math.cos(b) * r1, cy + Math.sin(b) * r1, v2); curls.seg(n++, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z); } } }
      curls.done(n); curls.show(wk);
      // 날개는 위로, 공기는 아래로. 화살표의 길이는 양력 계수를 따른다
      const len = Math.max(0, s.cl) * .5 * C; at(.3, up(.3) * T + .03, v1); lift.put(v1, v2.set(0, ca, -sa), len, k); decoP.localToWorld(v2.copy(lift.tip)); nLift.at(v2, k * smooth(.3, .8, len), 62, -4);
      along(L[1], ca + .42, p2); at(p2.x, p2.y, v1); push.put(v1, v2.set(0, -ca, sa), len, k); decoP.localToWorld(v2.copy(push.tip)); nPush.at(v2, k * smooth(.3, .8, len), 70, 2);
      if (hi) { along(hi, ca + 1.25, p2); at(p2.x, p2.y, v1); decoP.localToWorld(v1); } nStall.at(v1, hi ? wk * smooth(.1, .2, s.wake) : 0, 0, -20);
    },
    get flow() { return flow; }, get lines() { return L; }, XS, get state() { return { deg, cl: flow?.cl ?? 0, f: flow?.f ?? 1, wake: flow?.wake ?? 0 }; },
  };
})();
