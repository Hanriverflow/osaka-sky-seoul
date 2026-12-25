// ---------------------------------------------------------------------
//  마무리 장면: 다시 하나가 된 비행기가 종이를 떠나 난다. 종이에 앉아 있던 종이학들이 옆에서 함께 날고, 오려 낸 종이 구름이 뒤로 흘러간다
// ---------------------------------------------------------------------
SCENES.end = (() => {
  const G = asDeco(new THREE.Group()), say = sayer('end-say'), r = rng(21), T0 = 26; G.visible = false; deco.add(G);   // T0: 구름이 되풀이되는 시간(초)
  const paperM = new THREE.MeshStandardMaterial({ color: '#f3eee4', emissive: '#f3eee4', emissiveIntensity: .22, roughness: .9, side: THREE.DoubleSide });
  // 종이학: [옆, 위, 뒤, 크기, 날갯짓의 어긋남]. 날개 끝 두 점만 위아래로 움직인다
  const birds = [[-17, -3.2, -9, 1.15, 0], [-21, -4.6, -1, .95, 1.7], [-24, -2.4, 6, .8, 5.2], [13, 10, 9, 1, 4.4], [20, 8.5, 17, .85, 3.1]].map(([x, y, z, s, a]) => { const m = asDeco(sheet.crane()); m.material = paperM; G.add(m); return { m, x, y, z, s, a, p: m.geometry.attributes.position }; });
  const cloudT = (() => { const c = canv(512, 256), g = c.getContext('2d'), P = [[120, 170, 52], [190, 120, 70], [285, 105, 82], [375, 145, 62], [420, 180, 42]], all = d => { g.beginPath(); for (const [x, y, q] of P) { g.moveTo(x + q + d, y); g.arc(x, y, q + d, 0, 7); } g.roundRect(80 - d, 150 - d, 372 + d * 2, 72 + d * 2, 36 + d); g.fill(); }; g.fillStyle = '#8f9ab8'; all(3); g.fillStyle = '#fffdf7'; all(0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const clouds = Array.from({ length: 6 }, (_, i) => { const m = asDeco(new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudT, transparent: true, depthWrite: false, toneMapped: false }))), k = 7 + r() * 7; m.scale.set(k, k / 2, 1); m.renderOrder = -1; G.add(m); return { m, x: i % 2 ? 26 + r() * 18 : -20 - r() * 8, y: i % 2 ? 2 + r() * 12 : -6 + r() * 3, t: i / 6 }; });
  $('end-again').addEventListener('click', () => goTo(0));
  let t = 0;
  return {
    drive(want, dt) { if (!CALM) t += dt; want.y = 2.4; want.pitch = 5 * D2R; want.roll = 7 * Math.sin(t * .45) * D2R; want.yaw = 3 * Math.sin(t * .45 - .5) * D2R; want.fan = 2.6; },
    draw(w) {
      G.visible = w > 0; if (!w) return; const k = smooth(.25, 1, w); say(0, tell('하늘에서 날개 뒤 플랩이 스르륵 나오면, 곧 내린다는 뜻이야. 다음에 타면 꼭 찾아봐!', '다음에 창가에 앉으면 날개를 보세요. 플랩이 펴지기 시작하면 착륙이 가까워진 것입니다.'));
      for (const b of birds) { const f = Math.sin(t * 5 + b.a); b.p.setY(20, 1.35 + f * .75); b.p.setY(23, 1.4 + f * .75); b.p.needsUpdate = true; b.m.position.set(b.x + Math.sin(t * .6 + b.a) * .8, lerp(PAPER_Y, b.y + 1.2 + Math.sin(t * .9 + b.a) * .6, k), b.z + Math.sin(t * .4 + b.a * 2) * 1.2); b.m.rotation.set(.08, Math.PI, .16 * Math.sin(t * .6 + b.a + 1.2)); b.m.scale.setScalar(b.s * Math.max(k, .001)); }
      for (const [i, c] of clouds.entries()) { const u = (c.t + t / T0) % 1; c.m.position.set(c.x, c.y, i % 2 ? lerp(10, 80, u) : lerp(-26, 48, u)); c.m.material.opacity = k * smooth(0, .18, u) * (1 - smooth(.8, 1, u)); }
    },
    get state() { return { flying: birds.length, shown: G.visible, y: pose.y }; },
  };
})();
