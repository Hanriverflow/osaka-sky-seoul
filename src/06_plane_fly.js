// ---------------------------------------------------------------------
//  날아가는 비행기: 등불, 비행운, 자세와 움직이는 부품
//  비행기의 모양(06_parts, 06_plane)은 설명 페이지와 같은 소스를 쓴다. plane3d 폴더에 있다
// ---------------------------------------------------------------------
// 부드러운 빛 점: 항행등, 활주로등, 다리 조명 모두 이것으로 그린다
const ADD = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  },
  MIXB = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  };
const GV =
  /* glsl */ `attribute vec3 color; attribute float size; uniform vec3 uCam; uniform float uPx,uMin,uMax; varying vec3 vC; varying float vA;
void main(){ vec4 w=modelMatrix*vec4(position,1.); float d=distance(w.xz,uCam.xz); w.y-=d*d/${
    (2 * EARTH).toFixed(1)
  }; vec4 v=viewMatrix*w; float s=size*uPx/max(-v.z,.001); vA=min(1.,s/uMin); vA*=vA*exp(-d*.012); gl_PointSize=clamp(s,uMin,uMax); vC=color; gl_Position=projectionMatrix*v; }`;
const GF =
  `uniform float uI; varying vec3 vC; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*5.)*(1.-r); if(a<.002)discard; gl_FragColor=vec4(vC*uI*max(vA,.12)*a*2.2,0.); }`;
function glow(pts, { min = 2.2, max = 46 } = {}) {
  const g = new THREE.BufferGeometry(), c = [], s = [], p = [];
  for (const q of pts) {
    p.push(q.p.x, q.p.y, q.p.z);
    c.push(...q.c);
    s.push(q.s);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      vertexShader: GV,
      fragmentShader: GF,
      uniforms: { uCam: U.uCam, uPx: U.uPx, uMin: { value: min }, uMax: { value: max }, uI: { value: 1 } },
      ...ADD,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 8;
  return m;
}
// 등불의 자리 (몸통 좌표, m): 날개 끝의 빨강·초록 항행등과 꼬리 끝의 흰 등, 날개 끝의 섬광등, 몸통 위아래의 충돌 방지등, 날개 뿌리의 착륙등, 앞바퀴 다리의 유도등
const TIPZ = ST(A320.wing.tipLE),
  nav = glow([
    { p: V(-16.6, .5, TIPZ + .3), c: [3, .15, .1], s: .0013 },
    { p: V(16.6, .5, TIPZ + .3), c: [.1, 2.6, .5], s: .0013 },
    { p: V(0, 1.25, LEN / 2 + .15), c: [2, 2, 2], s: .0009 },
  ]),
  strobe = glow([
    { p: V(-16.75, .6, TIPZ + 1.2), c: [5, 5.4, 6], s: .0042 },
    { p: V(16.75, .6, TIPZ + 1.2), c: [5, 5.4, 6], s: .0042 },
  ]),
  beacon = glow([{ p: V(0, 2.25, -2), c: [5, .3, .15], s: .0028 }, { p: V(0, -2.28, 0), c: [5, .3, .15], s: .0028 }]),
  land = glow([
    { p: V(-2.5, -1.15, -5.75), c: [5, 4.8, 4.2], s: .005 },
    { p: V(2.5, -1.15, -5.75), c: [5, 4.8, 4.2], s: .005 },
  ]),
  noseL = glow([{ p: V(0, -2.7, ST(A320.noseGear) - .3), c: [4, 3.8, 3.4], s: .0034 }]);
// 창가 자리: 날개 뒤, 비상구에서 17번째 창 옆 (몸통 좌표, m). 객실 그림(09_cabin)은 눈이 CAB_EYE 에 있다고 보고 그려져 있어서, 그릴 때 그 차이만큼 옮겨서 넘긴다
const SEAT = { y: .47 + A320.winY - .4, z: ST(A320.exits[1].st + 17 * A320.winPitch) + .18 },
  CAB_EYE = { y: .47, z: 8.2 },
  PSC = LEN / 44.5; // 카메라 거리들이 길이 44.5m 인 비행기에 맞춰 적혀 있어서, 지금 길이에 맞게 줄이는 비율
body.add(nav, strobe, beacon, land, noseL);

// 비행운
const TR = 90,
  trailG = new THREE.BufferGeometry(),
  trP = new Float32Array(TR * 4 * 3),
  trD = new Float32Array(TR * 4 * 3),
  trI = new Float32Array(TR * 4 * 2);
{
  const ix = [];
  for (let e = 0; e < 2; e++) {
    for (let i = 0; i < TR; i++) {
      const a = (e * TR + i) * 2;
      for (const k of [0, 1]) {
        trI[(a + k) * 2] = i / (TR - 1);
        trI[(a + k) * 2 + 1] = k * 2 - 1;
      }
      if (i) ix.push(a, a - 2, a + 1, a + 1, a - 2, a - 1);
    }
  }
  trailG.setAttribute('position', new THREE.BufferAttribute(trP, 3).setUsage(THREE.DynamicDrawUsage));
  trailG.setAttribute('dir', new THREE.BufferAttribute(trD, 3).setUsage(THREE.DynamicDrawUsage));
  trailG.setAttribute('q', new THREE.BufferAttribute(trI, 2));
  trailG.setIndex(ix);
}
const trail = new THREE.Mesh(
  trailG,
  new THREE.ShaderMaterial({
    ...MIXB,
    side: THREE.DoubleSide,
    uniforms: { ...U, uA: { value: 0 } },
    vertexShader:
      `attribute vec3 dir; attribute vec2 q; varying vec2 vQ; uniform vec3 uCam; varying float vD; varying vec3 vV; void main(){ vQ=q; vec3 v=position-uCam; vD=length(v); vV=v/vD; vec3 s=normalize(cross(dir,v)); float w=mix(.0008,.030,pow(max(q.x,0.),1.5)); gl_Position=projectionMatrix*viewMatrix*vec4(position+s*w*q.y,1.); }`,
    fragmentShader:
      `${NOISE} uniform float uA,uTime; uniform vec3 uAmbA,uSunA,uSun; varying vec2 vQ; varying float vD; varying vec3 vV; void main(){ float x=vQ.x,e=1.-vQ.y*vQ.y; vec2 p=vec2(x*x*900.+uTime*.2,vQ.y*2.2); float n=fbm(p*vec2(.35,1.)+3.)*1.3; float a=smoothstep(.1,.9,e*(.5+n))*smoothstep(.05,.17,x)*pow(max(1.-x,0.),1.3)*uA*smoothstep(.004,.03,vD); float mu=dot(vV,uSun); float ph=.55+.35*vQ.y*0.+1.4*pow(max(mu,0.),10.); gl_FragColor=vec4(uSunA*.17*ph*(.75+.5*n)+uAmbA*.24+.012,a*.72); }`,
  }),
);
trail.frustumCulled = false;
trail.renderOrder = 6;
scene.add(trail);
const tAtS = (s) => {
  const k = kAtS(s);
  if (k <= 0) return 0;
  const d = ts.s[k] - ts.s[k - 1];
  return k - 1 + (d > 0 ? (s - ts.s[k - 1]) / d : 0);
};
function updateTrail(cur) {
  const a = smooth(8.2, 9.6, cur.y);
  trail.visible = a > .01;
  if (!trail.visible) return;
  trail.material.uniforms.uA.value = a;
  let i = 0;
  const h = cur.hdg * D2R;
  for (let e = 0; e < 2; e++) {
    for (let k = 0; k < TR; k++) {
      const back = .003 + 6 * (k / (TR - 1)) ** 1.9,
        s = cur.s - back / NM,
        p = F.posAt(s),
        q = F.posAt(s + .08),
        x = toX(p.lon) - O.x,
        z = toZ(p.lat) - O.z,
        dx = toX(q.lon) - O.x - x,
        dz = toZ(q.lat) - O.z - z,
        l = Math.hypot(dx, dz) || 1,
        o = (e ? 1 : -1) * A320.engX * .001;
      const y = k < 8 ? cur.y - .0022 : lerp(cur.y, sample(Math.max(0, tAtS(s))).y, clamp((k - 8) / 12)) - .0022,
        near = clamp(1 - k / 14),
        px0 = -Math.sin(h) * back + Math.cos(h) * o,
        pz0 = Math.cos(h) * back + Math.sin(h) * o;
      const px = lerp(x - dz / l * o, px0, near), pz = lerp(z + dx / l * o, pz0, near);
      for (let v = 0; v < 2; v++, i += 3) {
        trP[i] = px;
        trP[i + 1] = y;
        trP[i + 2] = pz;
        trD[i] = dx / l;
        trD[i + 1] = 0;
        trD[i + 2] = dz / l;
      }
    }
  }
  trailG.attributes.position.needsUpdate = trailG.attributes.dir.needsUpdate = true;
}
let shake = 0;
function updatePlane(cur, now, dt, snap) {
  const q = CALM ? 0 : smooth(.3, 3, cur.y), w = now * .001, t = cur.t;
  O.set(cur.x, 0, cur.z);
  world.position.set(-O.x, 0, -O.z);
  world.updateMatrixWorld();
  U.uOrg.value.copy(O);
  plane.position.set(0, cur.y + q * .0005 * Math.sin(w * .9), 0);
  plane.rotation.set(
    (cur.pitch + q * .25 * Math.sin(w * .7)) * D2R,
    -cur.hdg * D2R,
    -(cur.bank * 1.12 + q * .6 * Math.sin(w * .53 + 1)) * D2R,
  );
  const kd = (k) => snap ? 1 : 1 - Math.exp(-dt * k),
    go = (k, v, r) => {
      act[k] = snap ? v : act[k] + clamp(v - act[k], -dt * r, dt * r);
    };
  go('gear', t < 57 || t > 5085 ? 1 : 0, .24);
  go('flap', t < 110 ? .42 : t > 5150 ? 1 : t > 5000 ? .55 : t > 4860 ? .25 : 0, .22);
  go('sp', cur.phase >= 8 && cur.gs > 26 ? 1 : 0, 2.6);
  posePlane();
  const gnd = cur.phase === 0 || cur.phase >= 8;
  if (gnd) { for (const v of wheels) v.rotation.x -= cur.gs * .5144 / .584 * dt; }
  for (const f of fans) f.rotation.z += dt * 19;
  const n = U.uLamp.value ** 2;
  matBody.emissiveIntensity = 1.5 * smooth(.05, .6, n);
  matFin.emissiveIntensity = .42 * smooth(.1, .7, n);
  nav.material.uniforms.uI.value = .35 + .9 * n;
  strobe.material.uniforms.uI.value = (w % 1.25 < .06 || (w % 1.25 > .16 && w % 1.25 < .21)) ? .5 + n : 0;
  beacon.material.uniforms.uI.value = w % 1.1 < .13 ? .4 + .7 * n : 0;
  {
    const h = cur.hdg * D2R,
      x = camera.position.x,
      z = camera.position.z,
      f = (Math.sin(h) * x - Math.cos(h) * z) / (Math.hypot(x, z, camera.position.y - plane.position.y) || 1),
      k = (.3 + .7 * n) * smooth(3.2, 1.8, cur.y) * (cur.phase === 0 || cur.phase === 1 || cur.phase >= 5 ? 1 : 0) *
        smooth(-.05, .85, f);
    land.material.uniforms.uI.value = k;
    noseL.material.uniforms.uI.value = k * (act.gear > .9 ? 1 : 0);
    land.visible = noseL.visible = k > .01;
  }
}
