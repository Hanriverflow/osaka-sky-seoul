// ---------------------------------------------------------------------
//  세상에 놓인 것들. 공기 원근을 입히고, 알파 0 으로 "비행기가 아님"을 표시한다
// ---------------------------------------------------------------------
const vv = V(), fwd = V();
const inWorld = (m, extra = '') => {
  m.onBeforeCompile = (s) => {
    for (const k of ['uApL', 'uApT', 'uInv', 'uTime', 'uNight', 'uCsM', 'uCs', 'uCsOn', 'uSun', 'uOrg']) {
      s.uniforms[k] = U[k];
    }
    Object.assign(s.uniforms, { uPs, uPsM, uPsC });
    s.vertexShader = s.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying float vCd; varying vec3 vLp,vSp;',
    ).replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvCd=length(mvPosition.xyz); vLp=position; { vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvSp=(modelMatrix*q).xyz; }',
    );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      `#include <common>\nvarying float vCd; varying vec3 vLp,vSp; uniform float uTime,uNight; uniform vec3 uSun,uOrg;\n${APF}${SHADOWF}`,
    ).replace(
      '#include <lights_fragment_end>',
      '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=cloudSh(vSp.xz+uOrg.xz,max(vSp.y,0.));',
    ).replace('#include <opaque_fragment>', `${extra}\ngl_FragColor=vec4(aerial(outgoingLight,vCd),0.);`);
  };
  m.customProgramCacheKey = () => 'world' + extra;
  return m;
};

// ---------------------------------------------------------------------
//  활주로와 불빛
// ---------------------------------------------------------------------
const lights = new THREE.Group();
world.add(lights);
const PL = { value: new THREE.Vector4() }; // 착륙등이 비추는 곳
const RWF =
  /* glsl */ `${SKYF}${APF}${NOISE}${SHADOWF} uniform sampler2D uNum; uniform vec3 uSunG,uAmbG,uCam,uOrg; uniform vec4 uPl; uniform float uLen; varying vec2 vQ; varying vec3 vW;
float bar(float x,float c,float h){ float w=fwidth(x)*.7+1e-4; return smoothstep(h+w,h-w,abs(x-c)); }
void main(){ vec3 v=vW-uCam; float D=length(v); v/=D; float x=vQ.x,y=vQ.y,s=y>uLen*.5?uLen-y:y,X=y>uLen*.5?x:-x,ax=abs(x),fw=length(fwidth(vQ));
  float n=vn(vQ*.21)*.5+vn(vQ*1.3)*.3+vn(vQ*7.)*.2*smoothstep(1.,.1,fw)+.08; vec3 a=vec3(.092,.095,.101)*(.72+.55*n); a*=1.-.24*bar(fract(y/7.5)*7.5,3.75,.03)*smoothstep(.6,.1,fw)-.2*bar(fract(x/3.75)*3.75,1.87,.03)*smoothstep(.6,.1,fw); a*=1.-.10*smoothstep(.45,.6,vn(vec2(x*.9,y*.011)));
  float rub=smoothstep(120.,330.,s)*smoothstep(1050.,560.,s)*exp(-pow(ax/7.6,4.))*(.45+.55*vn(vec2(x*2.6,y*.009))); a*=1.-.72*rub;
  float wear=.82+.18*smoothstep(.25,.6,vn(vQ*2.2)+.2)-.35*rub,m=0.; m=max(m,bar(ax,29.2,.45)*step(0.,s)); m=max(m,bar(x,0.,.45)*bar(fract((s-60.)/50.)*50.,15.,15.)*step(58.,s));
  if(s<1000.){ float g=(ax-1.9)/3.55; m=max(m,bar(fract(g)*3.55,1.78,.9)*step(0.,g)*step(g,7.)*bar(s,21.,15.)); m=max(m,bar(ax,14.,4.)*bar(s,430.,30.)); for(int i=0;i<4;i++){ float c=i==0?160.:i==1?310.:i==2?610.:760.; float k=i==0||i==1?3.:i==2?2.:1.; for(float j=0.;j<k;j++) m=max(m,bar(ax,10.4+j*3.1,.95)*bar(s,c,11.25)); }
    vec2 u=vec2(X/18.+.5,(s-42.)/24.); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) m=max(m,texture2D(uNum,vec2((u.x+(y>uLen*.5?1.:0.))*.5,u.y)).r); }
  if(s<0.) m=max(m*0.,.0); a=mix(a,vec3(.68,.68,.66),m*wear*step(ax,30.5)); if(ax>30.6) a*=.86; if(s<0.) a=mix(a,vec3(.075,.078,.083),.7);
  float sh=cloudSh(vW.xz+uOrg.xz,0.),ps=planeSh(vW); vec3 E=uSunG*sh*ps*max(uSun.y,0.)+uAmbG*(.4+.6*ps); vec3 c=a*E*.3183*1.2+a*uNight*vec3(1.,.82,.6)*.12; vec2 pd=(vW.xz-uPl.xy)*18.; c+=a*uPl.z*vec3(1.,.95,.85)*1.5*exp(-dot(pd,pd));
  float cs=clamp(-v.y,0.,1.),fr=(.025+.5*pow(1.-cs,6.))*(1.-.6*m)*(.6+.6*n); vec3 r=normalize(vec3(v.x,abs(v.y)+.05,v.z)); c+=skyL(r)*fr*.55; vec3 H=normalize(uSun-v); c+=uSunG*sh*ps*pow(max(H.y,0.),60.)*.16*(1.-m); c=aerial(c,D); gl_FragColor=vec4(c,0.); }`;
APS.forEach((ap, k) => {
  const d = ap.b.clone().sub(ap.a),
    len = d.length(),
    dir = d.clone().normalize(),
    right = V(-dir.z, 0, dir.x),
    loc = (al, cr, y = .0006) => dir.clone().multiplyScalar(al).addScaledVector(right, cr).setY(y);
  ap.dir = dir;
  ap.right = right;
  ap.len = len;
  ap.at = (al, cr, y = 0) => loc(al, cr, y).add(ap.a);
  const c = canv(1024, 512), g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  (k ? ['15L', '33R'] : ['24L', '06R']).forEach((t, i) => {
    g.save();
    g.translate(256 + i * 512, 0);
    g.font = '700 250px Arial';
    g.scale(1.25, 1);
    g.fillText(t.slice(0, 2), 0, 370);
    g.fillText(t[2], 0, 130);
    g.restore();
  });
  const nt = new THREE.CanvasTexture(c);
  nt.anisotropy = 16;
  nt.flipY = false;
  // 글자 그림은 위가 활주로 안쪽: 세로를 뒤집어 쓴다
  {
    const q = canv(1024, 512), h = q.getContext('2d');
    h.translate(0, 512);
    h.scale(1, -1);
    h.drawImage(c, 0, 0);
    nt.image = q;
    nt.needsUpdate = true;
  }
  const geo = new THREE.BufferGeometry(), nS = 40, p = [], uv = [], ix = [];
  for (let i = 0; i <= nS; i++) {
    for (const x of [-.0375, .0375]) {
      const al = lerp(-.06, len + .06, i / nS), q = loc(al, x, 0);
      p.push(q.x, q.y, q.z);
      uv.push(x * 1000, al * 1000);
      if (i && x > 0) {
        const n = i * 2;
        ix.push(n, n - 2, n + 1, n + 1, n - 2, n - 1);
      }
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  const rw = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -30,
      uniforms: { ...GU, uNum: { value: nt }, uPl: PL, uLen: { value: len * 1000 } },
      vertexShader:
        'uniform vec3 uCam; varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; float d=distance(w.xz,uCam.xz); w.y-=d*d/12742.; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: RWF,
    }),
  );
  rw.frustumCulled = false;
  rw.renderOrder = 1;
  rw.position.copy(ap.a);
  world.add(rw);
  ap.rw = rw;
  const L = [], W1 = [2.4, 2.1, 1.5];
  for (let y = 0; y <= len; y += .06) {
    for (const x of [-.031, .031]) L.push({ p: loc(y, x), c: y > len - .6 ? [2.6, 1.5, .4] : W1, s: .0026 });
  }
  for (let y = .03; y < len; y += .03) {
    L.push({ p: loc(y, 0), c: y > len - .9 && (y * 33 | 0) % 2 ? [2.4, .3, .2] : [1.7, 1.7, 1.6], s: .0013 });
  }
  for (let x = -.03; x <= .031; x += .003) {
    L.push({ p: loc(-.012, x), c: [.2, 2.6, .8], s: .0026 });
    L.push({ p: loc(len + .012, x), c: [2.8, .2, .14], s: .0026 });
  }
  for (let y = .04; y < .9; y += .03) {
    for (const x of [-.012, -.009, .009, .012]) L.push({ p: loc(y, x), c: [1.6, 1.6, 1.5], s: .0012 });
  }
  for (let y = .03; y <= .9; y += .03) {
    for (let x = -2; x <= 2; x++) L.push({ p: loc(-y, x * .0022, .001), c: [2.6, 2.5, 2.2], s: .0034 });
  }
  for (let x = -.03; x <= .03; x += .0045) L.push({ p: loc(-.3, x, .001), c: [2.6, 2.5, 2.2], s: .0032 });
  for (let i = 0; i < 4; i++) {
    L.push({ p: loc(.4, -.052 - i * .009, .001), c: i < 2 ? [3, .3, .2] : [3, 2.9, 2.6], s: .009 });
  }
  for (const x of [-.18, -.19]) {
    for (let y = 0; y <= len; y += .05) L.push({ p: loc(y, x * (k ? 1 : -.8)), c: [.12, .3, 2.6], s: .0024 });
  }
  ap.lights = glow(L, { min: 1.7, max: 17 });
  ap.lights.position.copy(ap.a);
  lights.add(ap.lights);
  ap.flash = glow(Array.from({ length: 12 }, () => ({ p: V(), c: [5, 5.2, 6], s: .009 })), { min: 2, max: 40 });
  ap.flash.position.copy(ap.a);
  ap.flashAt = (i) => loc(-.9 + i * .05, 0, .0015);
  lights.add(ap.flash);
});

// ---------------------------------------------------------------------
//  다리: 아카시 해협 대교(현수교)와 인천대교(사장교)를 실제 치수로
// ---------------------------------------------------------------------
const bridges = [];
function bridge(A, B, o) {
  const a = V(toX(A[1]), 0, toZ(A[0])),
    b = V(toX(B[1]), 0, toZ(B[0])),
    len = a.distanceTo(b),
    dir = b.clone().sub(a).normalize(),
    g = new THREE.Group();
  g.position.copy(a);
  g.rotation.y = Math.atan2(-dir.x, -dir.z);
  const std = (c) => inWorld(new THREE.MeshStandardMaterial(c)),
    at = (y, x, h) => V(x, h, -y),
    mat = std({ color: o.color, roughness: .55, metalness: .25 }),
    road = std({ color: '#6d7278', roughness: .9 }),
    conc = std({ color: '#b9b5ab', roughness: .95 }),
    box = (w, h, d, p, m = mat, rx = 0, rz = 0) => {
      const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      q.position.copy(p);
      q.rotation.set(rx, 0, rz);
      g.add(q);
    };
  if (o.stay) box(.034, .0035, len, at(len / 2, 0, o.deck));
  else {
    for (const x of [-.0165, .0165]) for (const y of [-.006, .006]) box(.0012, .0012, len, at(len / 2, x, o.deck + y));
    for (const y of [-.0062]) box(.033, .0008, len, at(len / 2, 0, o.deck + y));
    for (let y = .007; y < len; y += .0142) {
      for (const x of [-.0165, .0165]) {
        box(.0009, .0155, .0009, at(y, x, o.deck), mat, .85 * ((y / .0142 | 0) % 2 ? 1 : -1));
      }
    }
  }
  box(.03, .001, len, at(len / 2, 0, o.deck + .0068), road);
  const L = [], T = o.towers.map((y) => y * len / o.real), wire = [];
  for (const y of T) {
    const wx = .0215 * (o.stay ? .45 : 1);
    for (const x of [-wx, wx]) box(.0072, o.h, .012, at(y, x, o.h / 2));
    if (!o.stay) {
      for (let i = 0; i < 5; i++) {
        const h0 = o.h * (.29 + i * .142), dh = o.h * .142, an = Math.atan2(2 * wx, dh);
        for (const s of [-1, 1]) box(.0032, Math.hypot(dh, 2 * wx), .0045, at(y, 0, h0 + dh / 2), mat, 0, s * an);
      }
    }
    for (const h of o.stay ? [.35, .97] : [.285, .995]) box(2 * wx + .006, .0075, .009, at(y, 0, o.h * h));
    box(.085, .013, .06, at(y, 0, .004), conc);
    L.push({ p: at(y, 0, o.h + .004), c: [4, .4, .25], s: .02 });
    for (let h = .1; h < 1; h += .07) {
      for (const x of [-.022, .022]) L.push({ p: at(y, x, o.h * h), c: [1.1, 1.3, 1.6], s: .009 });
    }
  }
  if (o.stay) {
    for (const y of T) {
      for (let i = 1; i <= 26; i++) {
        for (const s of [-1, 1]) {
          for (const x of [-.015, .015]) {
            wire.push(at(y, x * .3, o.h * (.6 + .38 * i / 26)), at(y + s * i * .0151, x, o.deck));
          }
        }
      }
    }
  } else {for (const x of [-.0175, .0175]) {
      const P = [],
        h = (y) => {
          const [p, q] = T, top = o.h, low = o.deck + .012;
          if (y < p) return lerp(o.deck, top, (y / p) ** 1.5);
          if (y > q) return lerp(o.deck, top, ((len - y) / (len - q)) ** 1.5);
          const k = (y - (p + q) / 2) / ((q - p) / 2);
          return lerp(low, top, k * k);
        };
      for (let i = 0; i <= 90; i++) P.push(at(len * i / 90, x, h(len * i / 90)));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 180, .00075, 6), mat));
      for (let y = .05; y < len; y += .0284) {
        wire.push(at(y, x, o.deck), at(y, x, h(y)));
        L.push({ p: at(y, x, h(y)), c: o.lamp(y / len), s: .0085 });
      }
    }}
  for (let y = 0; y < len; y += .045) {
    for (const x of [-.016, .016]) L.push({ p: at(y, x, o.deck + .012), c: [2.2, 1.35, .6], s: .0075 });
  }
  const wm = new THREE.LineBasicMaterial({ color: '#aab4b8', ...MIXB, opacity: .55 });
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), wm));
  g.updateMatrixWorld();
  for (const r of o.ramps || []) {
    const P = new THREE.CatmullRomCurve3(
        r.map(([la, lo], i) => g.worldToLocal(V(toX(lo), lerp(o.deck, .018, i / (r.length - 1)), toZ(la)))),
      ),
      pts = P.getSpacedPoints(48);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1],
        q = pts[i],
        m = new THREE.Mesh(new THREE.BoxGeometry(.033, .004, p.distanceTo(q) * 1.04), conc);
      m.position.copy(p).add(q).multiplyScalar(.5);
      m.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
      g.add(m);
      L.push({ p: q.clone().setY(q.y + .012), c: [2.2, 1.35, .6], s: .0075 });
      if (i % 2) box(.02, q.y, .006, V(q.x, q.y / 2, q.z), conc);
    }
  }
  // 상자가 많으므로 재질별로 하나로 합친다
  const by = new Map();
  for (const m of [...g.children]) {
    if (m.isMesh) {
      m.updateMatrix();
      const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      q.applyMatrix4(m.matrix);
      (by.get(m.material) || by.set(m.material, []).get(m.material)).push(q);
      g.remove(m);
    }
  }
  for (const [m, qs] of by) {
    const n = qs.reduce((s, q) => s + q.attributes.position.count, 0),
      P = new Float32Array(n * 3),
      Q = new Float32Array(n * 3);
    let i = 0;
    for (const q of qs) {
      P.set(q.attributes.position.array, i);
      Q.set(q.attributes.normal.array, i);
      i += q.attributes.position.array.length;
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(P, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    const M = new THREE.Mesh(G, m);
    M.frustumCulled = false;
    g.add(M);
  }
  g.userData = { wm, l: glow(L, { min: 1.6, max: 30 }), c: a.clone().add(b).multiplyScalar(.5) };
  g.add(g.userData.l);
  world.add(g);
  bridges.push(g);
}
bridge([34.6023, 135.0087], [34.6313, 135.03328], {
  towers: [.96, 2.951],
  real: 3.911,
  h: .298,
  deck: .072,
  color: '#93aaa4',
  lamp: (k) => [[.5, 1.5, 2.6], [.4, 2.2, 1.5], [2.4, .9, 1.8]][Math.floor(k * 12) % 3],
});
bridge([37.41759, 126.55871], [37.40991, 126.57431], {
  towers: [.42, 1.22],
  real: 1.64,
  h: .2385,
  deck: .08,
  stay: true,
  color: '#c9ccd0',
  ramps: [
    [[37.41759, 126.55871], [37.42028, 126.55414], [37.4251, 126.54808], [37.42967, 126.54457], [37.43601, 126.53947]],
    [[37.40991, 126.57431], [37.40795, 126.57901], [37.40607, 126.58475], [37.4049, 126.59113], [37.40475, 126.59815], [
      37.40556,
      126.60644,
    ]],
  ],
});

// ---------------------------------------------------------------------
//  배와 물살
// ---------------------------------------------------------------------
const ships = (() => {
  const r = rng(77),
    P = [],
    add = (la, lo, h, L) => P.push({ x: toX(lo), z: toZ(la), h: h * D2R, L, v: lerp(5, 9, r()) / 1000 });
  for (
    const q of [
      [34.52, 135.09, 40, .19],
      [34.545, 135.17, 235, .26],
      [34.60, 135.11, 70, .15],
      [34.565, 135.02, 300, .29],
      [34.585, 134.955, 285, .17],
      [34.617, 135.06, 120, .11],
      [34.49, 135.02, 20, .13],
      [34.635, 135.155, 260, .22],
      [34.41, 135.17, 210, .16],
      [34.38, 135.12, 30, .2],
      [34.63, 134.9, 95, .24],
      [34.655, 134.8, 280, .14],
      [34.44, 135.09, 190, .1],
      [36.06, 129.62, 200, .24],
      [36.0, 129.75, 20, .18],
      [36.10, 129.5, 330, .13],
      [37.30, 126.52, 20, .26],
      [37.34, 126.47, 200, .19],
      [37.41, 126.36, 330, .15],
      [37.27, 126.42, 45, .22],
      [37.45, 126.33, 170, .12],
      [37.36, 126.55, 25, .28],
      [37.52, 126.24, 300, .11],
    ]
  ) add(...q);
  const hull = new THREE.Shape();
  hull.moveTo(-.075, -.5);
  hull.lineTo(.075, -.5);
  hull.lineTo(.08, .3);
  hull.quadraticCurveTo(.07, .46, 0, .5);
  hull.quadraticCurveTo(-.07, .46, -.08, .3);
  const hg = new THREE.ExtrudeGeometry(hull, { depth: .06, bevelEnabled: false });
  hg.rotateX(-Math.PI / 2);
  const M = inWorld(new THREE.MeshStandardMaterial({ roughness: .7, vertexColors: true })), G = [];
  const col = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count, a = new Float32Array(n * 3), k = C(c);
    for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    G.push(g);
  };
  col(hg, '#5a2b27');
  const bx = (w, h, d, x, y, z, c) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    col(g, c);
  };
  bx(.13, .09, .07, 0, .1, .4, '#eceae4');
  bx(.09, .03, .04, 0, .155, .4, '#d8d5cc');
  bx(.03, .05, .03, 0, .18, .43, '#c8553d');
  const cs = ['#b5483a', '#3c6e9e', '#d8a03c', '#4d8a5a', '#cfcac0', '#7a4a8c'];
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 3; j++) {
      bx(.044, .028 + .022 * (r() * 3 | 0), .074, (j - 1) * .046, .072, -.36 + i * .08, cs[r() * 6 | 0]);
    }
  }
  const n = G.reduce((s, g) => s + g.attributes.position.count, 0), g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const a = new Float32Array(n * 3);
    let i = 0;
    for (const q of G) {
      a.set(q.attributes[k].array, i);
      i += q.attributes[k].array.length;
    }
    g.setAttribute(k, new THREE.BufferAttribute(a, 3));
  }
  const I = new THREE.InstancedMesh(g, M, P.length);
  I.frustumCulled = false;
  world.add(I);
  const wg = new THREE.PlaneGeometry(1, 1, 1, 12);
  wg.rotateX(-Math.PI / 2);
  wg.translate(0, 0, .5);
  const W = new THREE.InstancedMesh(
    wg,
    new THREE.ShaderMaterial({
      ...MIXB,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -60,
      uniforms: GU,
      vertexShader:
        'varying vec2 vQ; varying float vD; uniform vec3 uCam; void main(){ vQ=vec2(position.x*2.,position.z); vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); float d=distance(w.xz,uCam.xz); w.y-=d*d/12742.; vec4 v=viewMatrix*w; vD=length(v.xyz); gl_Position=projectionMatrix*v; }',
      fragmentShader:
        `${APF}${NOISE} uniform vec3 uSunG,uAmbG,uSun; varying vec2 vQ; varying float vD; void main(){ float y=vQ.y,x=abs(vQ.x),e=.1+.86*y; float arm=smoothstep(.16,.0,abs(x-e)-.02)*(1.-y)*.8,co=smoothstep(.16+.05*y,.02,x)*pow(1.-y,.6); float n=vn(vec2(vQ.x*9.,y*70.))*.6+vn(vec2(vQ.x*22.,y*160.))*.4; float a=clamp(arm*n*1.3+co*(.35+.75*n),0.,1.)*smoothstep(0.,.02,y)*(1.-y); vec3 c=vec3(.72)*(uSunG*max(uSun.y,0.)+uAmbG)*.3183; gl_FragColor=vec4(aerial(c,vD),a*.8); }`,
    }),
    P.length,
  );
  W.frustumCulled = false;
  W.renderOrder = 2;
  world.add(W);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0);
  return (t) => {
    P.forEach((s, i) => {
      const d = (t - 2600) * s.v * .25,
        x = s.x + Math.sin(s.h) * d,
        z = s.z - Math.cos(s.h) * d,
        dc = Math.hypot(x - camAbs.x, z - camAbs.z),
        k = dc < 60 ? s.L : 1e-5;
      q.setFromAxisAngle(Y, -s.h);
      I.setMatrixAt(i, m.compose(vv.set(x, .0005 - dc * dc / (2 * EARTH), z), q, V(k, k, k)));
      W.setMatrixAt(
        i,
        m.compose(
          vv.set(x + Math.sin(s.h) * s.L * -.3, .0012, z + Math.cos(s.h) * s.L * .3),
          q,
          V(k * 1.5, 1, k * 7.5),
        ),
      );
    });
    I.instanceMatrix.needsUpdate = W.instanceMatrix.needsUpdate = true;
  };
})();

// ---------------------------------------------------------------------
//  종이학 떼
// ---------------------------------------------------------------------
const NC = 40,
  craneG = new THREE.BufferGeometry(),
  cranes = (() => {
    const v = [], T = (...a) => v.push(...a.flat());
    const N0 = [0, .12, -.8],
      H0 = [0, 1.0, -1.35],
      K0 = [0, .74, -1.78],
      TL = [0, 1.15, 1.6],
      Bk = [0, .08, .75],
      Bt = [0, -.4, 0],
      S = .3;
    for (const m of [1, -1]) {
      const s = [S * m, .16, 0];
      T(
        Bt,
        N0,
        s,
        Bt,
        s,
        Bk,
        N0,
        [0, .5, 0],
        s,
        s,
        [0, .5, 0],
        Bk,
        [.13 * m, .02, -.6],
        N0,
        H0,
        [.13 * m, .02, .55],
        TL,
        Bk,
        H0,
        [.05 * m, .86, -1.28],
        K0,
      );
      T(
        [.1 * m, .2, -.72],
        [.1 * m, .27, .06],
        [1.0 * m, .31, -.1],
        [.1 * m, .27, .06],
        [.55 * m, .29, .42],
        [1.0 * m, .31, -.1],
        [.1 * m, .27, .06],
        [.1 * m, .14, .8],
        [.55 * m, .29, .42],
        [1.0 * m, .31, -.1],
        [.55 * m, .29, .42],
        [1.95 * m, .3, .28],
      );
    }
    craneG.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    craneG.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, flatShading: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: U.uTime, uSunA: U.uSunA, uSun: U.uSun, uNight: U.uNight });
      s.vertexShader = 'uniform float uTime; varying vec3 vP; varying float vI;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `vec3 transformed=position; vP=position; vI=float(gl_InstanceID); float ph=float(gl_InstanceID)*2.4; float fl=sin(uTime*3.1+ph)*.55+.16; float ax=max(abs(position.x)-.12,0.); transformed.y+=ax*fl+ax*ax*fl*.18; transformed.x*=1.-.12*fl*fl;`,
        );
      s.fragmentShader = 'uniform vec3 uSunA,uSun; uniform float uNight; varying vec3 vP; varying float vI;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n{ vec2 q=vP.xz*5.; float k=mod(vI,4.),p=0.; if(k<1.){ vec2 f=fract(q)-.5; p=smoothstep(.2,.14,length(f)); } else if(k<2.){ p=smoothstep(.1,.02,abs(fract(q.y*.8+abs(vP.x)*.8)-.5)-.12); } else if(k<3.){ vec2 f=vec2(fract(q.x+floor(q.y)*.5)-.5,fract(q.y)); float r=length(f); p=smoothstep(.05,.02,abs(r-.42)-.02)+smoothstep(.05,.02,abs(r-.24)-.02); } diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.95,.86),p*.42); }`,
        )
          .replace(
            '#include <emissivemap_fragment>',
            'totalEmissiveRadiance=diffuseColor.rgb*(uSunA*.05*max(0.,.4+.6*dot(normal,normalize((viewMatrix*vec4(-uSun,0.)).xyz)))+uNight*.35);',
          );
    };
    const I = new THREE.InstancedMesh(craneG, m, NC);
    const cols = ['#e8573f', '#f0a93a', '#f7ecd2', '#ef7fa8', '#4fa9cf', '#9674db', '#ffffff', '#f07a5c'];
    for (let i = 0; i < NC; i++) I.setColorAt(i, C(cols[i % cols.length]));
    I.frustumCulled = false;
    I.visible = false;
    scene.add(I);
    return I;
  })();
const crS = (() => {
  const r = rng(99);
  return Array.from(
    { length: NC },
    (_, i) => ({
      x: (i % 2 ? 1 : -1) * lerp(24, 92, r()),
      y: lerp(-20, 28, r()),
      z: lerp(-110, 40, r()),
      s: lerp(2.6, 5.2, r()),
      p: r() * 6.28,
      q: lerp(.25, .6, r()),
      d: r(),
    }),
  );
})();
const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), sc = V();
let craneK = 0, craneO = 0; // 나타나고 떠나는 정도(보는 시간 기준)
const CR0 = 1540, CR1 = 1880;
function updateCranes(cur, now, dt, snap) {
  const on = cur.t > CR0 && cur.t < CR1;
  if (snap) {
    craneK = on ? clamp((cur.t - CR0) / 40) : 0;
    craneO = 0;
  }
  if (fly.play || !fly.on) {
    craneK = clamp(craneK + (on ? dt / 4.5 : 0));
    craneO = on ? 0 : clamp(craneO + dt / 5);
    if (craneO >= 1) craneK = 0;
  }
  cranes.visible = craneK > 0;
  if (!cranes.visible) return;
  const w = now * .001, h = -cur.hdg * D2R, ch = Math.cos(h), sh = Math.sin(h);
  crS.forEach((c, i) => {
    const k = smooth(c.d * .45, .55 + c.d * .45, craneK), o = smooth(c.d * .3, .7 + c.d * .3, craneO);
    const x = c.x * (1 + 1.6 * (1 - k)) + 9 * Math.sin(w * c.q + c.p),
      y = c.y - 60 * (1 - k) + 110 * o + 6 * Math.sin(w * c.q * 1.4 + c.p * 2),
      z = c.z + 240 * (1 - k) - 420 * o + 12 * Math.cos(w * c.q * .8 + c.p);
    vv.set((x * ch + z * sh) * .001, cur.y + y * .001, (-x * sh + z * ch) * .001);
    eu.set(.12 * Math.sin(w * c.q + c.p), h - .22 * Math.cos(w * c.q + c.p), -.25 * Math.cos(w * c.q + c.p));
    cranes.setMatrixAt(i, mtx.compose(vv, qt.setFromEuler(eu), sc.setScalar(c.s * .001 * Math.max(.001, k * (1 - o)))));
  });
  cranes.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------------
//  구름 위에 떠오르는 여행 사진 (카메라 앞을 천천히 지나간다)
// ---------------------------------------------------------------------
const PHOTO_T0 = 2010, frames = [], photoScene = new THREE.Scene();
let photoSec = 0; // 빛 번짐 없이 또렷하게 보이도록 마지막에 따로 그린다
function buildPhotos() {
  for (const f of frames.splice(0)) {
    photoScene.remove(f.g);
    f.t.dispose();
  }
  photoSec = gift.photos.length ? Math.max(24, gift.photos.length * 5.4 + 3) : 0;
  gift.photos.forEach((src, i) => {
    const im = new Image(), g = new THREE.Group(), c = canv(4, 4), t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    m.renderOrder = 20;
    g.add(m);
    g.visible = false;
    photoScene.add(g);
    const f = { g, m, t, i, side: i % 2 ? -1 : 1 };
    frames.push(f);
    im.onload = () => {
      const k = 900 / Math.max(im.width, im.height), w = im.width * k, h = im.height * k, p = 34, b = 96;
      c.width = w + p * 2 + 40;
      c.height = h + p + b + 40;
      const x = c.getContext('2d');
      x.shadowColor = 'rgba(8,12,34,.5)';
      x.shadowBlur = 18;
      x.shadowOffsetY = 6;
      x.fillStyle = '#fffdf8';
      x.fillRect(20, 16, w + p * 2, h + p + b);
      x.shadowColor = 'transparent';
      x.drawImage(im, 20 + p, 16 + p, w, h);
      f.w = c.width;
      f.h = c.height;
      t.dispose();
      t.needsUpdate = true;
    };
    im.src = src;
  });
}
function updatePhotos(sec, now) { // sec: 사진 장면이 시작된 뒤 흐른 시간(초). 음수면 숨긴다
  const n = frames.length;
  if (!n) return;
  const span = photoSec / n, w = now * .001, asp = camera.aspect, th = Math.tan(camera.fov * D2R / 2);
  for (const f of frames) {
    const k = sec < 0 ? -1 : (sec - f.i * span) / (span * 1.12);
    f.g.visible = k > 0 && k < 1 && !!f.w && fly.on;
    if (!f.g.visible) continue;
    const a = smooth(0, .24, k),
      b = smooth(.8, 1, k),
      dist = lerp(lerp(9, 1, 1 - (1 - a) ** 2), .62, b) * .06,
      big = asp > 1 ? .54 : .42,
      s = Math.min(big / f.h, (asp > 1 ? .37 : .74) * asp / f.w) * 2 * th * .06,
      x = f.side * (asp > 1 ? lerp(.2, .55, a) + b * 1.1 : .05 + b * 1.6) * th * asp * dist,
      y = (.12 + .06 * a + .02 * Math.sin(w * .8 + f.i)) * th * dist;
    f.g.position.set(x, y, -dist);
    f.g.rotation.set(
      .04 * Math.sin(w * .7 + f.i),
      -f.side * lerp(.7, .16, a) - f.side * b * .8,
      f.side * -.05 + .025 * Math.sin(w * .9 + f.i * 2),
    );
    f.m.scale.set(f.w * s, f.h * s, 1);
    f.m.material.opacity = Math.min(smooth(0, .12, k), 1 - smooth(.9, 1, k));
  }
}

// ---------------------------------------------------------------------
//  도착 축하: 불꽃놀이와 별로 쓴 이름
// ---------------------------------------------------------------------
// 마지막 장면은 해가 지는 남서쪽 하늘을 본다: hF 보는 방향, hR 그 오른쪽
const VIEWAZ = F.arrCrs + 94,
  icn = APS[1],
  hR = V(Math.cos(VIEWAZ * D2R), 0, Math.sin(VIEWAZ * D2R)),
  hF = V(Math.sin(VIEWAZ * D2R), 0, -Math.cos(VIEWAZ * D2R)),
  stop = V(toX(ts.lon[N - 1]), 0, toZ(ts.lat[N - 1]));
const party = new THREE.Group();
party.position.copy(stop);
world.add(party);
const LOOP = 18, BUR = [], UPN = innerWidth < innerHeight ? .1 : 0; // UPN: 세로 화면에서는 글씨를 더 높이 띄운다
// BUR: 터지는 순간들(자리, 색, 크기)
const fire = (() => { // 불씨 하나하나가 꼬리를 끌며 날아가다 식는다
  const r = rng(11),
    M = HQ ? 300 : 150,
    o = [],
    d = [],
    c = [],
    q = [],
    cols = [[1, .42, .16], [1, .22, .34], [.30, .55, 1], [1, .74, .30], [.26, .95, .55], [.78, .34, 1], [1, .52, .66]],
    put = (O1, D, C1, Q) => {
      o.push(O1.x, O1.y, O1.z);
      d.push(...D);
      c.push(...C1);
      q.push(...Q);
    };
  for (let b = 0; b < 36; b++) {
    const dist = lerp(.95, 1.7, r()), t0 = b * .47 + r() * .3;
    let x, y;
    do {
      x = lerp(-.62, .62, r());
      y = lerp(.15, .44 + UPN, r());
    } while (t0 > 1.6 && Math.abs(x) < .42 && y > .185 + UPN && y < .345 + UPN);
    const p = V().addScaledVector(hF, dist).addScaledVector(hR, x * dist);
    p.y = y * dist;
    const k = r(),
      ty = k < .46 ? 0 : k < .74 ? 1 : k < .88 ? 2 : 3,
      co = ty === 1 ? [1, .60, .22] : cols[r() * cols.length | 0],
      c2 = cols[r() * cols.length | 0],
      R = lerp(.085, .15, r()) * (ty === 1 ? 1.25 : 1),
      n1 = r() * 6.28,
      n2 = r() * 1.2;
    BUR.push({ p, t0, co, R });
    for (let i = 0; i < M; i++) {
      let z = r() * 2 - 1,
        a = r() * 6.283,
        s = Math.sqrt(1 - z * z),
        v = [s * Math.cos(a), z, s * Math.sin(a)],
        m = R * (.90 + .14 * r()),
        cc = co;
      if (ty === 2) {
        const e = a, u = [Math.cos(e), Math.sin(e) * Math.sin(n2), Math.sin(e) * Math.cos(n2)];
        v = [u[0] * Math.cos(n1) - u[2] * Math.sin(n1), u[1], u[0] * Math.sin(n1) + u[2] * Math.cos(n1)];
        m = R * (.98 + .04 * r());
      }
      if (ty === 3 && i % 3 === 0) {
        m *= .5;
        cc = c2;
      }
      put(p, v.map((e) => e * m), cc, ty === 1 ? [t0, r(), 1.15, 1.15] : [t0, r(), ty === 2 ? .24 : .42, 2.3]);
    }
    for (let i = 0; i < 5; i++) put(p, [0, 0, 0], [1, .72, .4], [t0, i / 5, -1, 1]); // 솟아오르는 불씨
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [k, a, n] of [['o', o, 3], ['d', d, 3], ['c', c, 3], ['q', q, 4]]) {
    g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), n));
  }
  g.instanceCount = q.length / 4;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      ...ADD,
      side: THREE.DoubleSide,
      uniforms: { uT: { value: -1 }, uInv: U.uInv, uPx: U.uPx },
      vertexShader:
        /* glsl */ `attribute vec3 o,d,c; attribute vec4 q; uniform float uT,uPx; uniform vec2 uInv; varying vec3 vC; varying vec2 vL;
    vec3 P(float t){ float e=1.-exp(-t*q.w); return o+d*e-vec3(0.,.0098/q.w*(t-e/q.w),0.); }
    void main(){ float t=mod(uT-q.x+1.4,${LOOP}.)-1.4; if(uT<q.x-1.4) t=-9.; vec3 a,b; float A; vec3 col=c;
      if(q.z<0.){ float s=clamp((t+1.4)/1.4-q.y*.05,0.,1.),s0=max(s-.05,0.); a=vec3(o.x,o.y*(1.-(1.-s0)*(1.-s0)),o.z); b=vec3(o.x+.0012*sin(q.y*40.+s*30.),o.y*(1.-(1.-s)*(1.-s)),o.z); A=(t>-1.4&&t<0.)?.8*(1.-s*.7):0.; }
      else { float life=q.w<1.5?4.3:2.5+q.y*.5; a=P(max(t-q.z,0.)); b=P(max(t,0.)); float x=clamp(t/life,0.,1.); A=t<0.?0.:pow(1.-x,1.5)*(1.+1.6*exp(-t*4.))*mix(.10,1.,smoothstep(0.,.32,t)); col=mix(vec3(1.,.92,.78),c,smoothstep(.0,.34,t)); if(q.w>1.5) A*=mix(1.,.35+1.3*step(.45,fract(t*8.+q.y*9.)),smoothstep(.55,.8,x)); }
      vec4 u=projectionMatrix*modelViewMatrix*vec4(a,1.),v=projectionMatrix*modelViewMatrix*vec4(b,1.); vec2 R=1./uInv,e=(v.xy/v.w-u.xy/u.w)*R*.5; float L=length(e); vec2 k=L>.01?e/L:vec2(1.,0.),n=vec2(-k.y,k.x); float w=clamp(.0018*uPx/v.w,1.2,8.); vec4 z=position.x>.5?v:u; z.xy+=((position.x>.5?k:-k)*w+n*position.y*w)/R*2.*z.w; vL=vec2(position.x*(L+2.*w)-w,position.y*w)/w; vC=col*A*4.2; gl_Position=A<.004?vec4(2.,2.,2.,1.):z; vL.x=position.x>.5?1.:-L/w-1.; }`,
      fragmentShader:
        'varying vec3 vC; varying vec2 vL; void main(){ float x=max(vL.x,0.),r=length(vec2(x,vL.y)); float s=exp(-r*r*3.2)*(1.-smoothstep(.75,1.,r)),k=vL.x<0.?exp(vL.x*.11):1.; vec3 c=vC*s*k*k+vC.rgb*0.; if(max(c.r,max(c.g,c.b))<.002) discard; gl_FragColor=vec4(c,0.); }',
    }),
  );
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 9;
  party.add(m);
  return m;
})();
const flash = (() => { // 터지는 순간의 환한 빛
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(BUR.flatMap((b) => b.p.toArray()), 3));
  g.setAttribute('c', new THREE.Float32BufferAttribute(BUR.flatMap((b) => b.co), 3));
  g.setAttribute('q', new THREE.Float32BufferAttribute(BUR.flatMap((b) => [b.t0, b.R]), 2));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { uT: { value: -1 }, uPx: U.uPx },
      vertexShader:
        `attribute vec3 c; attribute vec2 q; uniform float uT,uPx; varying vec3 vC; void main(){ float t=mod(uT-q.x,${LOOP}.); float A=uT<q.x?0.:exp(-t*5.)*.80+exp(-t*1.4)*.11; vC=mix(vec3(1.,.9,.75),c,smoothstep(0.,.25,t))*A; vec4 v=modelViewMatrix*vec4(position,1.); gl_PointSize=A<.004?0.:min(q.y*3.4*uPx/-v.z,900.); gl_Position=projectionMatrix*v; }`,
      fragmentShader:
        'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float a=pow(1.-r,2.6); gl_FragColor=vec4(vC*a,0.); }',
    }),
  );
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 8;
  party.add(m);
  return m;
})();
let nameSky = null;
const NW = .62, NDIST = .92, NY = .262; // 하늘 글씨의 너비, 거리, 높이(km)
function buildName() {
  if (nameSky) {
    party.remove(nameSky);
    nameSky.geometry.dispose();
    nameSky.material.dispose();
  }
  const text = starsOf(), c = canv(1400, 300), g = c.getContext('2d'), r = rng(31);
  g.font = '700 190px "Gowun Batang", AppleMyungjo, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(text).width;
  g.translate(700, 150);
  if (w > 1320) g.scale(1320 / w, 1320 / w);
  g.fillStyle = '#fff';
  g.fillText(text, 0, 0);
  const d = g.getImageData(0, 0, 1400, 300).data, p = [], f = [], q = [], S = HQ ? 4 : 5;
  for (let y = 0; y < 300; y += S) {
    for (let x = 0; x < 1400; x += S) {
      if (d[(y * 1400 + x) * 4 + 3] > 120) {
        p.push((x - 700 + (r() - .5) * 3.4) / 1400 * NW, (150 - y + (r() - .5) * 3.4) / 1400 * NW, 0);
        const e = r() * 6.283, k = .2 + r() * .5;
        f.push(Math.cos(e) * k * 1.3, .08 + Math.sin(e) * k * .6, (r() - .5) * .4);
        q.push(r());
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('f', new THREE.Float32BufferAttribute(f, 3));
  geo.setAttribute('q', new THREE.Float32BufferAttribute(q, 1));
  nameSky = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { uK: { value: 0 }, uPx: U.uPx, uTime: U.uTime, uS: { value: 1 } },
      vertexShader:
        'attribute vec3 f; attribute float q; uniform float uK,uPx,uTime,uS; varying float vA; void main(){ float k=clamp(uK*1.5-q*.5,0.,1.); k=k*k*(3.-2.*k); vec3 p=mix(f,position,k); p.y+=.0011*sin(uTime*1.3+q*30.)*k; vA=(.35+.65*k)*smoothstep(0.,.12,uK)*(.72+.42*sin(uTime*(2.+q*3.)+q*40.)); vec4 v=modelViewMatrix*vec4(p,1.); gl_PointSize=clamp(.0040*uS*uPx/-v.z*(.7+.6*q),2.,16.); gl_Position=projectionMatrix*v; }',
      fragmentShader:
        'varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*4.)*(1.-r); if(a<.01)discard; gl_FragColor=vec4(vec3(1.9,1.45,.82)*a*vA*1.9,0.); }',
    }),
  );
  nameSky.frustumCulled = false;
  nameSky.visible = false;
  nameSky.renderOrder = 10;
  nameSky.position.copy(hF).multiplyScalar(NDIST);
  nameSky.position.y = NY + UPN;
  nameSky.rotation.y = -VIEWAZ * D2R;
  party.add(nameSky);
}
let endT = 0; // 멈춘 뒤 흐른 시간(초)
function updateLights(cur, now) {
  const n = U.uLamp.value ** 1.5, hr = cur.hdg * D2R;
  PL.value.set(Math.sin(hr) * .062, -Math.cos(hr) * .062, (.15 + .85 * n) * smooth(.12, .02, cur.y), 0);
  APS.forEach((a, k) => {
    const dst = Math.hypot(a.x - camAbs.x, a.z - camAbs.z), v = dst < 60;
    a.rw.visible = dst < 26;
    a.lights.visible = v;
    a.lights.material.uniforms.uI.value = .02 + .88 * smooth(.02, .5, n);
    a.flash.visible = v && (k ? cur.phase >= 5 : cur.t < 200);
    if (a.flash.visible) {
      const i = Math.floor(now * .001 * 24) % 26, p = a.flash.geometry.attributes.position;
      for (let j = 0; j < 12; j++) {
        const q = i === j ? a.flashAt(j) : vv.set(0, -9, 0);
        p.setXYZ(j, q.x, q.y, q.z);
      }
      p.needsUpdate = true;
      a.flash.material.uniforms.uI.value = .35 + .6 * n;
    }
  });
  for (const b of bridges) {
    const c = b.userData.c, d = Math.hypot(c.x - camAbs.x, c.z - camAbs.z);
    b.visible = d < 70;
    b.position.y = -d * d / (2 * EARTH);
    b.userData.l.material.uniforms.uI.value = .03 + 1.05 * smooth(.08, .6, n);
    b.userData.wm.color.setScalar(lerp(.22, .03, smooth(0, .8, n)));
    b.userData.wm.opacity = .6 * smooth(26, 5, d);
  }
  fire.visible = flash.visible = endT > 8;
  fire.material.uniforms.uT.value = flash.material.uniforms.uT.value = endT - 9.6;
  if (fire.visible) {
    vv.set(0, 0, 0);
    for (const b of BUR) {
      const t = (endT - 9.6 - b.t0) % LOOP;
      if (endT - 9.6 > b.t0 && t < 2.4) {
        const k = Math.exp(-t * 2.4) * b.R * 9;
        vv.x += b.co[0] * k;
        vv.y += b.co[1] * k;
        vv.z += b.co[2] * k;
      }
    }
    U.uAmbG.value.addScaledVector(vv, .16);
    U.uAmbA.value.addScaledVector(vv, .16);
    fill.color.setRGB(1 + vv.x * 1.6, .95 + vv.y * 1.6, .9 + vv.z * 1.6);
  } else fill.color.set('#fff3e4'); // 불꽃이 땅과 비행기를 물들인다
  if (nameSky) {
    nameSky.visible = endT > 11;
    nameSky.material.uniforms.uK.value = clamp((endT - 12) / 4.5);
    const w = 2 * Math.atan(Math.tan(camera.fov * D2R / 2) * camera.aspect),
      k = Math.min(1, w * .9 / (2 * Math.atan(NW / 2 / NDIST)));
    nameSky.scale.setScalar(k);
    nameSky.material.uniforms.uS.value = k;
  }
}
