// ---------------------------------------------------------------------
//  덧그림: 화살표·선·점·글자처럼 비행기 위에 얹어 그리는 것들
//  종이 설계도에 잉크로 그린 것처럼 보이게, 선은 어디서 보든 같은 굵기로 긋는다. 종이에 그림자를 드리우지 않는다
// ---------------------------------------------------------------------
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const INK = '#22305a', CORAL = '#ee6a4d', GOLD = '#f0a23c', SKY = '#6f8fc0', PAPER = '#fffaf0';
const DECO = 1;                                  // 덧그림이 놓이는 층. 보는 카메라는 이 층도 그리고, 그림자를 찍는 카메라는 그리지 않는다
camera.layers.enable(DECO);
const deco = new THREE.Group(); scene.add(deco);                                   // 세상에 놓는 덧그림
const decoP = new THREE.Group(); decoP.scale.setScalar(.001); plane.add(decoP);   // 비행기에 붙어 함께 움직이는 덧그림 (단위 m, 몸통 좌표)
const asDeco = o => { o.traverse(c => { c.layers.set(DECO); c.castShadow = c.receiveShadow = false; c.frustumCulled = false; }); return o; };
const cam3 = V(), a3 = V(), b3 = V(), c3 = V();

// 잉크 선: 선분 n 개까지. 점을 다시 적을 때마다 버퍼를 새로 만들지 않도록 자리를 미리 잡아 두고 그 안에 고쳐 쓴다
// seg(i, x1, y1, z1, x2, y2, z2) 로 적고, done(k) 로 k 개만 그리게 한다. px 는 선의 굵기(화면의 점), dash 를 주면 점선 [그은 길이, 띈 길이] (m)
function inkLines(n, color = INK, px = 1.5, dash, parent = deco) {
  const g = new LineSegmentsGeometry(); g.setPositions(new Float32Array(n * 6)); g.instanceCount = 0;
  const m = new LineMaterial({ color, linewidth: px, dashed: !!dash, dashSize: dash?.[0] ?? 1, gapSize: dash?.[1] ?? 1, worldUnits: false }), o = asDeco(new LineSegments2(g, m)), d = g.attributes.instanceStart.data, a = d.array; parent.add(o);
  let dist = null; if (dash) { o.computeLineDistances(); dist = g.attributes.instanceDistanceStart.data; }
  return { o, m, px, n,
    seg(i, x1, y1, z1, x2, y2, z2) { const k = i * 6; a[k] = x1; a[k + 1] = y1; a[k + 2] = z1; a[k + 3] = x2; a[k + 4] = y2; a[k + 5] = z2; },
    done(k = n) { g.instanceCount = k; d.needsUpdate = true; if (dist) { const q = dist.array; let s = 0; for (let i = 0; i < k; i++) { const j = i * 6, l = Math.hypot(a[j + 3] - a[j], a[j + 4] - a[j + 1], a[j + 5] - a[j + 2]); if (i && (a[j] !== a[j - 3] || a[j + 1] !== a[j - 2] || a[j + 2] !== a[j - 1])) s = 0; q[i * 2] = s; q[i * 2 + 1] = s += l; } dist.needsUpdate = true; } },
    show(w) { o.visible = w > .01; m.linewidth = px * Math.min(1, w * 1.4); } };   // 진하기 대신 굵기로 나타났다 사라진다 (선이 겹친 자리가 얼룩지지 않는다)
}
// 점들을 차례로 잇는 선을 적는다. P 는 Vector3 의 배열. i 번째 선분부터 적고, 다음 번호를 돌려준다
const inkPath = (L, i, P, close) => { for (let k = 1; k < P.length; k++) L.seg(i++, P[k - 1].x, P[k - 1].y, P[k - 1].z, P[k].x, P[k].y, P[k].z); if (close) { const A = P[P.length - 1], B = P[0]; L.seg(i++, A.x, A.y, A.z, B.x, B.y, B.z); } return i; };

// 종이를 오려 붙인 듯한 납작한 화살표. 늘 보는 쪽으로 면을 돌린다. put(뿌리, 방향, 길이, 진하기) 로 놓는다 (세상 좌표, m)
// k 는 크기: 1 일 때 몸통 굵기 1.3m, 머리 폭 3.2m
function paperArrow(color, k = 1, parent = deco) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(21); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex([0, 1, 2, 0, 2, 6, 5, 3, 4]);
  const fill = asDeco(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthWrite: false }))), edge = inkLines(7, INK, 1.6, null, parent), P = Array.from({ length: 7 }, () => V()), d = V(), s = V(); fill.renderOrder = 3; edge.o.renderOrder = 4; parent.add(fill);
  return { fill, edge, tip: V(), mid: V(),
    put(from, dir, len, w = 1) {
      const on = w > .01 && len > .05; fill.visible = on; edge.o.visible = on; if (!on) return;
      d.copy(dir).normalize(); parent.worldToLocal(cam3.copy(camera.position)); s.copy(cam3).sub(from).cross(d); if (s.lengthSq() < 1e-8) s.set(1, 0, 0); s.normalize();
      const q = Math.min(1, len / (4.4 * k)), hl = 2.6 * k * q, hw = .65 * k * q, hh = 1.6 * k * q, n = len - hl;
      P[0].copy(from).addScaledVector(s, -hw); P[1].copy(from).addScaledVector(s, hw); P[2].copy(P[1]).addScaledVector(d, n); P[6].copy(P[0]).addScaledVector(d, n);
      P[3].copy(from).addScaledVector(d, n).addScaledVector(s, hh); P[5].copy(from).addScaledVector(d, n).addScaledVector(s, -hh); P[4].copy(from).addScaledVector(d, len);
      P.forEach((p, i) => p.toArray(pos, i * 3)); g.attributes.position.needsUpdate = true; fill.material.opacity = w;
      inkPath(edge, 0, [P[0], P[1], P[2], P[3], P[4], P[5], P[6]], true); edge.done(7); edge.show(w);
      this.tip.copy(P[4]); this.mid.copy(from).addScaledVector(d, len / 2);
    } };
}

// 손글씨로 쓰는 글. 손글씨 글꼴의 숫자 1 은 모음 ㅣ 와, 7 은 '기' 와 똑같이 생겨서 "1초에 13바퀴" 를 읽을 수 없다. 숫자만 b 로 싸서 또박또박한 글꼴로 쓴다 (shell.html 의 .say b)
// 읽히는 글(textContent)은 그대로다. 한 번에 갈아 끼워서, 화면 낭독기가 한마디를 토막 내어 읽지 않게 한다
const handText = (el, text) => el.replaceChildren(...String(text).split(/(\d+)/).filter(Boolean).map(part => /^\d/.test(part) ? Object.assign(document.createElement('b'), { textContent: part }) : part));
// 화면에 얹는 쪽지 글자. at(세상의 점, 진하기, 옆으로·아래로 비킬 거리 px) 로 그 점 옆에 놓는다. cls 에 hand 가 있으면 손글씨다
// 쪽지의 폭은 한 번 재서 적어 둔다. 글꼴이 뒤늦게 도착하면 폭이 달라지므로, 그때는 noteGen 을 올려서 모두 다시 재게 한다 (13_main 의 inkFonts)
const noteBox = $('notes'), noteV = V(), NOTE = []; let noteGen = 0;
function note(text, cls = '') {
  const el = Object.assign(document.createElement('div'), { className: `note ${cls}`.trim() }), write = /\bhand\b/.test(cls) ? t => handText(el, t) : t => { el.textContent = t; }; write(text); noteBox.append(el);
  let gen = 0; const n = { el, on: false, w: 0, h: 0, x: 0, y: 0, to: 0, off: NaN };   // w, h: 글자의 크기 (0 이면 다시 잰다) / x, y: 놓고 싶은 자리 / to, off: 다른 쪽지를 비켜 위아래로 옮길 거리와 지금 옮긴 거리(px)
  NOTE.push(n);
  return { el, set(t) { if (el.textContent !== t) { write(t); n.w = 0; } },
    at(p, w = 1, dx = 0, dy = 0) {
      const on = w > .02; if (on !== n.on) { n.on = on; el.classList.toggle('on', on); n.w = 0; n.off = NaN; } if (!on) return; if (gen !== noteGen) { gen = noteGen; n.w = 0; }
      noteV.copy(p).project(camera); const W = canvas.clientWidth, H = canvas.clientHeight; if (!n.w) { n.w = el.offsetWidth; n.h = el.offsetHeight; }
      n.x = clamp((noteV.x * .5 + .5) * W + dx, n.w / 2 + 6, W - n.w / 2 - 36); n.y = (.5 - noteV.y * .5) * H + dy; el.style.opacity = Math.min(1, w * 1.3).toFixed(2);   // 화면 밖으로 나가지 않게. 오른쪽은 장을 고르는 점의 자리를 비워 둔다
    } };
}
// 장면이 쪽지를 다 놓은 다음에 부른다. 서로 겹친 쪽지는 위아래로 반씩 밀어서 떼고, 좁은 화면에서는 글과 조작판 사이(top ~ low)를 벗어나지 않게 한 뒤 화면에 적는다
function layNotes(dt, top, low) {
  const L = NOTE.filter(n => n.on), GAP = 3, k = CALM ? 1 : 1 - Math.exp(-dt * 12); for (const n of L) n.to = clamp(n.y, top + n.h / 2, low - n.h / 2);
  for (let r = 0, moved = true; r < 20 && moved; r++) { moved = false;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j], ox = (A.w + B.w) / 2 + GAP - Math.abs(A.x - B.x), oy = (A.h + B.h) / 2 + GAP - Math.abs(A.to - B.to); if (ox <= 0 || oy <= .5) continue;
      const d = A.to <= B.to ? oy / 2 : -oy / 2; A.to = clamp(A.to - d, top + A.h / 2, low - A.h / 2); B.to = clamp(B.to + d, top + B.h / 2, low - B.h / 2); moved = true; } }
  for (const n of L) { const o = n.to - n.y; n.off = isNaN(n.off) ? o : n.off + (o - n.off) * k; n.el.style.transform = `translate(${n.x.toFixed(1)}px,${(n.y + n.off).toFixed(1)}px) translate(-50%,-50%)`; }
}
// 가장자리가 흐릿한 종이 한 장 (가로 w, 세로 h m). 가까이서 보는 장면에서 뒤의 비행기를 가려, 앞에 그린 선이 잘 보이게 한다. 처음에는 숨겨 둔다
function paperSheet(w, h) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), d = g.createImageData(256, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, e = Math.min(x, 255 - x) / 20, f = Math.min(y, 127 - y) / 16; d.data[i] = 251; d.data[i + 1] = 246; d.data[i + 2] = 236; d.data[i + 3] = 255 * smooth(0, 1, e) * smooth(0, 1, f); } g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = asDeco(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }))); m.renderOrder = 1; m.visible = false; return m;
}
// 장면의 한마디를 적는 곳. 열쇠가 바뀔 때만 글을 고쳐 쓴다 (화면 낭독기가 같은 말을 되풀이해 읽지 않게)
const sayer = id => { const el = $(id); let was; return (key, text) => { if (key !== was) { was = key; handText(el, text); } }; };
// 조작판의 막대: put(0~1). 화면 낭독기에는 text(퍼센트) 를 읽어 준다. 매 장 불러도 보이는 값이 바뀔 때만 고쳐 쓴다
const gauge = (id, text) => { const el = $(id), box = el.parentElement; let was = '', pct = -1; return k => { const t = `scaleX(${clamp(k).toFixed(3)})`; if (t !== was) el.style.transform = was = t; const n = Math.round(clamp(k) * 100); if (n !== pct) { pct = n; box.setAttribute('aria-valuenow', n); box.setAttribute('aria-valuetext', text(n)); } }; };
// 조작판을 만지는 손짓과 자판이 페이지를 넘기는 일과 엇갈리지 않게 한다. 발판(turn-rud)은 손을 떼면 스스로 가운데로 돌아가므로 뺀다
//   막대에서 시작해 위아래로 미는 손짓: 브라우저가 페이지를 넘기려고 거둬 가기 직전에 막대가 손 닿은 자리로 튄다. 거둬 가면 누르기 전 값으로 되돌린다
for (const r of document.querySelectorAll('#panel input[type=range]:not(#turn-rud)')) { let was = null; r.addEventListener('pointerdown', () => { was = r.value; }); r.addEventListener('pointerup', () => { was = null; }); r.addEventListener('pointercancel', () => { if (was !== null && r.value !== was) { r.value = was; r.dispatchEvent(new Event('input', { bubbles: true })); } was = null; }); }
//   막대나 조종간을 잡은 채로 사이띄개를 누르면 페이지가 한 화면 넘어가서 만지던 것이 사라진다. 조종간에서는 페이지를 넘기는 다른 키도 막는다 (막대에서 그 키들은 값을 바꾸는 데 쓰인다)
$('panel').addEventListener('keydown', e => { const pad = e.target.matches('[data-keys]'); if ((pad || e.target.matches('input[type=range]')) && (e.key === ' ' || pad && ['PageUp', 'PageDown', 'Home', 'End'].includes(e.key))) e.preventDefault(); });
// 둥근 점 하나를 그린 그림. 점 무리를 그릴 때 쓴다
const dotT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); return t; })();
// 점 무리: n 개까지. 자리(position)와 색(color)을 고쳐 쓰고 done(k) 로 k 개만 그린다. px 는 점의 크기(화면의 점)
function inkDots(n, px = 5, parent = deco) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3).fill(1); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setDrawRange(0, 0);
  const m = new THREE.PointsMaterial({ size: px, sizeAttenuation: false, map: dotT, alphaTest: .5, vertexColors: true, transparent: true }), o = asDeco(new THREE.Points(g, m)); o.renderOrder = 5; parent.add(o);
  return { o, m, pos, col, n, px, done(k = n) { g.setDrawRange(0, k); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; }, show(w) { o.visible = w > .01; m.size = px * Math.min(1, w * 1.4); } };
}
