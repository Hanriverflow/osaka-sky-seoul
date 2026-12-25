// ---------------------------------------------------------------------
//  분해: 부품을 낱개로 흩었다가 다시 모은다
//  모델(06_plane)은 그대로 둔다. 낱개마다 그것을 감싸는 빈 묶음을 하나 끼워 넣고, 그 묶음만 옮긴다
// ---------------------------------------------------------------------
// 낱개가 흩어져 가는 자리 (m): [함께 움직이는 큰 부품, 바깥쪽으로, 위로, 뒤로]. 큰 부품이 먼저 떠나고, 거기 달린 것이 뒤따라 떨어진다
const SPREAD = {
  fuselage: [null, 0, 0, 0], cockpit: [null, 0, 2.6, -1.3], belly: [null, 0, -2.6, 0],
  wing: [null, 5, 0, 0], sharklet: ['wing', 2.6, .8, 0], slat: ['wing', 0, .5, -2.4], flap: ['wing', 0, -.9, 2.6], aileron: ['wing', 0, -.4, 2.4], spoiler: ['wing', 0, 2.2, .8], fairing: ['wing', 0, -2.5, 1.6],
  nacelle: [null, 6.4, -3.2, -3.8], fan: ['nacelle', 0, 0, -3], nozzle: ['nacelle', 0, 0, 3.4], pylon: [null, 5.8, -.5, -2.2],
  fin: [null, 0, 3.2, .8], rudder: ['fin', 0, 0, 2.6], stabilizer: [null, 3.2, .6, 1.2], elevator: ['stabilizer', 0, 0, 2.2],
  nosegear: [null, 0, -2.4, 0], maingear: [null, .6, -2.6, 0], antenna: [null, 0, 1.7, 0],
};
const WIDE = .3;                                 // 다 흩어지면 차지하는 폭이 이만큼 늘어난다. 보는 거리도 그만큼 물러선다
const units = new Map();                         // '부품:낱개' → { part, unit, wraps: 감싼 묶음들, c0: 한가운데(몸통 좌표), base: 함께 움직이는 낱개, own, off: 지금 옮겨진 거리 }
let ex = 0;                                      // 지금 흩어진 정도. 0 = 다 모임, 1 = 다 흩어짐
{
  // 그 묶음 아래의 조각이 모두 한 낱개의 것이면 그 낱개의 이름, 여러 낱개가 섞여 있으면 ''
  const seen = new Map(), kind = o => { if (seen.has(o)) return seen.get(o); let k = o.isMesh && o.userData.part ? `${o.userData.part}:${o.userData.unit}` : null; for (const c of o.children) { const q = kind(c); if (q !== null) k = k === null || k === q ? q : ''; } seen.set(o, k); return k; };
  // 낱개를 통째로 옮길 수 있는 가장 큰 묶음을 찾는다. 바퀴 다리는 다리 묶음째로, 엔진은 덮개·팬·배기구가 한 묶음에 섞여 있으니 조각마다
  const whole = new Set(); body.traverse(o => { if (!o.isMesh || !o.userData.part) return; let c = o; while (c.parent !== body && kind(c.parent)) c = c.parent; whole.add(c); });
  const gear = act.gear; act.gear = 1; posePlane(); body.updateMatrixWorld(true);   // 한가운데는 바퀴를 내린 모습으로 잰다
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), one = new THREE.Box3();
  for (const c of whole) {
    const k = kind(c), p = c.parent, w = new THREE.Group(); p.add(w); w.add(c);
    // 흩어지는 방향은 몸통 기준으로 적혀 있다. 다른 묶음 안에 든 것은 그 묶음이 보는 방향으로 바꿔서 옮긴다
    w.userData.q = new THREE.Quaternion().setFromRotationMatrix(m.multiplyMatrices(inv, p.matrixWorld)).invert();
    let u = units.get(k); if (!u) { const [part, unit] = k.split(':'), [base, x, y, z] = SPREAD[part], s = unit[0] === 'R' ? 1 : unit[0] === 'L' ? -1 : 0, low = part === 'antenna' && (unit === '3' || unit === '4');   // 배 쪽 안테나는 아래로
      units.set(k, u = { part, unit, wraps: [], box: new THREE.Box3(), c0: V(), base: base ? `${base}:${s ? unit[0] : ''}` : null, own: V(x * s, low ? -y : y, z), off: V() }); }
    u.wraps.push(w);
  }
  body.updateMatrixWorld(true); for (const u of units.values()) { for (const w of u.wraps) w.traverse(o => { if (o.isMesh) u.box.union(one.setFromObject(o)); }); u.box.getCenter(u.c0).applyMatrix4(inv); }
  units.get('fuselage:').c0.set(0, A320.fusH / 2 - .15, ST(9.5));   // 몸통의 이름표는 속이 아니라 등에 단다
  act.gear = gear; posePlane();
}
function setExplode(e) {
  if (e === ex && setExplode.done) return; setExplode.done = true; ex = e; const k1 = smooth(0, .7, e), k2 = smooth(.25, 1, e);
  for (const u of units.values()) { u.off.copy(u.own).multiplyScalar(u.base ? k2 : k1); if (u.base) u.off.addScaledVector(units.get(u.base).own, k1); for (const w of u.wraps) w.position.copy(u.off).applyQuaternion(w.userData.q); }
  stageRange(1 + .3 * e);
}
// 낱개의 한가운데가 지금 있는 곳 (세상 좌표)
const unitAt = (u, out) => body.localToWorld(out.copy(u.c0).add(u.off));

// 고른 부품에 산호색을 엷게 입힌다. 재질은 여러 부품이 함께 쓰므로 바꾸지 않고, 같은 모양을 한 겹 덧그린다
const tintM = new THREE.MeshBasicMaterial({ color: '#ee6a4d', transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
let tinted = [];
function tintPart(id) {
  for (const t of tinted) t.parent.remove(t); tinted = []; if (!id) return; const L = []; body.traverse(o => { if (o.isMesh && o.userData.part === id) L.push(o); });
  for (const o of L) { const t = new THREE.Mesh(o.geometry, tintM); t.userData = { part: id, unit: o.userData.unit, tint: true }; t.renderOrder = 2; o.add(t); tinted.push(t); }
}
// 화면의 그 자리에 보이는 부품. x, y 는 화면의 점(CSS px)
const picker = new THREE.Raycaster(), pickAt = V2();
function partAt(x, y) {
  picker.setFromCamera(pickAt.set(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2), camera);
  for (const h of picker.intersectObject(body, true)) { let o = h.object, on = !o.userData.tint && !!o.userData.part; for (; o && on; o = o.parent) on = o.visible; if (on) return h.object.userData.part; }
  return null;
}
