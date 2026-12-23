// ---------------------------------------------------------------------
//  도시: 오픈스트리트맵의 건물 모양과 높이로 세우고, 지붕에는 위성사진을 입힌다
// ---------------------------------------------------------------------
const city = new THREE.Group();
world.add(city);
const CF = /* glsl */ `${SKYF}${APF}${NOISE}${SHADOWF}
uniform sampler2D uMos; uniform float uLamp; uniform vec3 uSunG,uAmbG,uCam,uOrg; varying vec3 vW,vN,vU; varying float vS; varying vec2 vT;
void main(){ vec3 v=vW-uCam; float D=length(v); v/=D; vec3 N=normalize(vN),K=vec3(1.30,1.22,1.10),al; float s1=fract(vS*7.13+.17),s2=fract(vS*23.7),s3=fract(vS*61.3),g=0.,lit=0.,F0=.07; vec3 lc=vec3(1.,.70,.38);
  if(N.y>.5) al=texture2D(uMos,vT).rgb*K;
  else { float ty=floor(vU.z/1000.),h=vU.z-ty*1000.; vec3 av=texture2D(uMos,vT,5.).rgb*K,w0=mix(vec3(.47,.45,.41),vec3(.70,.68,.63),s1); w0=mix(w0,vec3(.40,.29,.22),step(.88,s2)); al=mix(w0,av*1.15,.38);
    float tall=smoothstep(48.,85.,h)*step(.3,s3); vec2 cs=mix(vec2(mix(2.4,4.6,s2),3.3),vec2(1.7,3.9),tall),c=vU.xy/cs,fw=max(fwidth(c),vec2(1e-4)),f=fract(c),lo=mix(vec2(mix(.06,.24,s3),.30),vec2(.05,.10),tall),hi=mix(vec2(mix(.94,.76,s3),.80),vec2(.95,.94),tall);
    vec2 w=smoothstep(lo-fw*.6,lo+fw*.6,f)*smoothstep(hi+fw*.6,hi-fw*.6,f); float fa=smoothstep(.4,1.2,max(fw.x,fw.y)); g=mix(w.x*w.y,(hi.x-lo.x)*(hi.y-lo.y),fa)*step(5.6,h);
    if(ty>.5&&ty<1.5){ F0=.30; c=vU.xy/vec2(3.,2.2); fw=max(fwidth(c),vec2(1e-4)); f=fract(c); fa=smoothstep(.4,1.2,max(fw.x,fw.y)); float y=vU.y/h,bd=step(.10,y)*step(y,.44)+step(.52,y)*step(y,.84); g=bd*mix(smoothstep(.03-fw.x,.05+fw.x,f.x)*smoothstep(.04-fw.y,.07+fw.y,f.y),.9,fa); al=mix(vec3(.66,.67,.68),av,.15)*(y>.84?1.08:1.); }
    if(ty>1.5){ float q=vU.x/.9,e=smoothstep(.8,.3,fwidth(q)); al=mix(mix(vec3(.60,.62,.64),vec3(.50,.55,.60),s2),av*1.2,.3)*(1.+e*.10*sin(q*6.2832)); vec2 d=vec2(fract(vU.x/34.)*34.-17.,vU.y); float door=step(abs(d.x),6.)*step(d.y,min(h*.62,9.))*step(.35,h12(vec2(floor(vU.x/34.),vS*50.))); al=mix(al,al*.62,door*step(12.,h*1.8)); g=step(h*.80,vU.y)*step(vU.y,h*.90)*.55*step(.4,s3); al=mix(al,vec3(.12,.25,.48),step(h*.93,vU.y)*step(.55,s1)*.7); }
    vec2 id=floor(c); float p=mix(.34,.58,tall)*(.6+.8*s2); lit=g*mix(step(1.-p,h12(id+vS*91.)),p,fa); lc=mix(lc,vec3(.80,.90,1.),step(.6,h12(floor(id*vec2(.14,1.))+vS*17.))*.9); }
  float sh=cloudSh(vW.xz+uOrg.xz,max(vW.y,0.)),nl=max(dot(N,uSun),0.),ao=N.y>.5?1.:.42+.58*smoothstep(-2.,16.,vU.y); vec3 E=uSunG*sh*nl+uAmbG*(.52+.48*N.y)*ao+uSunG*sh*max(uSun.y,0.)*.11*(1.-N.y)*ao; vec3 col=al*E*.3183*1.28;
  if(g>0.){ vec3 R=reflect(v,N); R.y=abs(R.y)+.02; float F=F0+.7*pow(1.-max(dot(-v,N),0.),4.); vec3 H=normalize(uSun-v),q=skyL(normalize(R))*F*1.25+E*.006+uSunG*sh*pow(max(dot(N,H),0.),500.)*2.6; col=mix(col,q,g*.9); }
  col+=lc*lit*uLamp*1.5; gl_FragColor=vec4(aerial(col,D),0.); }`;
const CV =
  'attribute vec4 nr; attribute vec3 uw; uniform vec3 uCam; uniform float uSize; varying vec3 vW,vN,vU; varying float vS; varying vec2 vT; void main(){ vN=nr.xyz; vS=nr.w; vU=uw; vT=position.xz/uSize; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; float d=distance(w.xz,uCam.xz); w.y-=d*d/12742.; gl_Position=projectionMatrix*viewMatrix*w; }';
// 게이트에 서 있는 비행기(길이 40m 기준)
const parked = (() => {
  const P = [],
    N = [],
    C = [],
    tri = (a, b, c, col) => {
      const n = V().subVectors(b, a).cross(V().subVectors(c, a)).normalize();
      for (const q of [a, b, c]) {
        P.push(q.x, q.y, q.z);
        N.push(n.x, n.y, n.z);
        C.push(...col);
      }
    },
    quad = (a, b, c, d, col) => {
      tri(a, b, c, col);
      tri(a, c, d, col);
    };
  const W = [.86, .86, .85],
    G = [.62, .64, .67],
    K = [.05, .05, .06],
    lathe = (pts, x, y, z, n, col) => {
      for (let i = 1; i < pts.length; i++) {
        for (let j = 0; j < n; j++) {
          const q = (k, m) => {
            const [r, zz, dy = 0] = pts[k], a = m / n * 2 * Math.PI;
            return V(x + r * Math.cos(a), y + dy + r * Math.sin(a), z + zz);
          };
          const a = q(i - 1, j),
            b = q(i - 1, j + 1),
            c = q(i, j + 1),
            d = q(i, j),
            cc = typeof col === 'function' ? col(i) : col;
          tri(a, d, c, cc);
          tri(a, c, b, cc);
        }
      }
    };
  lathe(
    [[0, -20], [.95, -19.3], [1.6, -17.8], [2, -15.2], [2, 7], [1.75, 11, .2], [1.1, 16, .75], [.3, 20, 1.3]],
    0,
    3.7,
    0,
    14,
    W,
  );
  for (const s of [-1, 1]) {
    const w = (a, b, c, d, t, col) => {
      const u = V(0, t, 0);
      if (s > 0) {
        quad(a.clone().add(u), d.clone().add(u), c.clone().add(u), b.clone().add(u), col);
        quad(a, b, c, d, col);
      } else {
        quad(a.clone().add(u), b.clone().add(u), c.clone().add(u), d.clone().add(u), col);
        quad(a, d, c, b, col);
      }
    };
    w(V(s * 1.5, 2.7, -4.6), V(s * 17.6, 4.3, 4.6), V(s * 17.6, 4.3, 6.2), V(s * 1.5, 2.7, 3.4), .32, G);
    w(V(s * .6, 5.1, 15.2), V(s * 6.4, 5.7, 18.8), V(s * 6.4, 5.7, 20), V(s * .6, 5.1, 18.6), .16, G);
    lathe([[.75, 0], [1.15, .3], [1.15, 2.4], [.6, 4]], s * 5.9, 2.05, -5.2, 12, (i) => i > 2 ? G : W);
    lathe([[0, .25], [1, .25]], s * 5.9, 2.05, -5.2, 12, K);
    lathe([[.55, -.35], [.55, .35]], s * 2.6, .55, 1.6, 8, K);
  }
  lathe([[.4, -.2], [.4, .2]], 0, .4, -14.6, 8, K);
  quad(V(-1.1, 4.5, -18.2), V(1.1, 4.5, -18.2), V(1.3, 5.1, -17.2), V(-1.3, 5.1, -17.2), K);
  const mk = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P.splice(0), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N.splice(0), 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C.splice(0), 3));
      return g;
    },
    body = mk();
  for (const x of [-.16, .16]) quad(V(x, 5.3, 12.4), V(x, 5.6, 19.2), V(x, 11.6, 20.6), V(x, 11.6, 18.4), [1, 1, 1]);
  const tail = mk(),
    mat = inWorld(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, side: THREE.DoubleSide })),
    cols = ['#2b57a5', '#c8372d', '#1f8a8c', '#e07a2c', '#6a3f8f', '#2c3f66', '#d44f7a', '#8aa53a'].map((C2) =>
      new THREE.Color(C2)
    );
  return (list) => {
    const A = new THREE.InstancedMesh(body, mat, list.length),
      B = new THREE.InstancedMesh(tail, mat, list.length),
      o = new THREE.Object3D();
    list.forEach(([x, z, nx, nz, len, s, y], i) => {
      o.position.set(x / 1000, y + .0002, z / 1000);
      o.rotation.set(0, Math.atan2(nx, nz), 0);
      o.scale.setScalar(len / 40000);
      o.updateMatrix();
      A.setMatrixAt(i, o.matrix);
      B.setMatrixAt(i, o.matrix);
      B.setColorAt(i, cols[s * 97 % cols.length | 0]);
    });
    A.frustumCulled = B.frustumCulled = false;
    const g = new THREE.Group();
    g.add(A, B);
    g.free = () => {
      A.dispose();
      B.dispose();
    };
    return g;
  };
})();
// 멀리서도 보이는 높은 건물들: 우메다, 나카노시마, 혼마치, 난바, 아베노, 오사카 비즈니스 파크, 벤텐초, 코스모스퀘어, 린쿠, 고베, 송도, 청라
const CZ = 14,
  CN = 2 ** CZ,
  CS = WC / CN,
  cityT = new Map(),
  SKYL = [
    ...new Set(
      [
        [34.705, 135.49],
        [34.7025, 135.5],
        [34.693, 135.493],
        [34.692, 135.51],
        [34.682, 135.502],
        [34.662, 135.5],
        [34.646, 135.514],
        [34.691, 135.533],
        [34.669, 135.461],
        [34.638, 135.415],
        [34.411, 135.299],
        [34.69, 135.195],
        [34.68, 135.182],
        [37.39, 126.645],
        [37.397, 126.63],
        [37.378, 126.66],
        [37.41, 126.665],
        [37.533, 126.64],
      ].map(([a, b]) => Math.floor(merX(b) * CN) + '/' + Math.floor(merY(a) * CN)),
    ),
  ].map((k) => k.split('/').map(Number));
let ofm = null, ofmAsk = 0, cityOn = [];
class CityTile {
  constructor(x, y, far) {
    this.x = x;
    this.y = y;
    this.far = far;
    this.ox = (x / CN - OX) * WC;
    this.oz = (y / CN - OY) * WC;
    this.box = new THREE.Box3(V(this.ox, 0, this.oz), V(this.ox + CS, .4, this.oz + CS));
    this.dem = demRes(12, x >> 2, y >> 2);
    this.g = null;
    this.res = new Res(async (r) => {
      const h = this.dem.h, gy = new Float32Array(65 * 65), n = far ? 1 : this.sharp ? 4 : 2;
      if (h) {
        for (let j = 0; j < 65; j++) {
          for (let i = 0; i < 65; i++) {
            gy[j * 65 + i] = Math.max(0, h[Math.min(255, (y & 3) * 64 + j) * 256 + Math.min(255, (x & 3) * 64 + i)]) *
              EXAG / 1000;
          }
        }
      }
      if (Math.min(...APS.map((a) => Math.hypot(a.x - this.ox - CS / 2, a.z - this.oz - CS / 2))) < 3.4) {
        for (let i = 0; i < 4225; i++) {
          gy[i] = Math.max(gy[i], .0016 * EXAG);
        }
      }
      try {
        const d = await work('city', {
          u: ofm.replace('{z}', CZ).replace('{x}', x).replace('{y}', y),
          S: CS * 1000,
          gy,
          minH: far ? 42 : 0,
          n,
          map: mapCut(CZ, x, y),
          gsi: (x + .5) / CN > JAPAN ? GSI : null,
          X: x,
          Z: y,
        }, x * 5 + y * 3);
        this.tex = imgTex(d.img, HQ ? 8 : 2);
        await upload(this.tex);
        this.make(d);
      } catch {
        this.bad = true;
      }
    });
  }
  make(d) {
    const g = this.g = new THREE.Group(), G = new THREE.BufferGeometry();
    this.lod = d.lod;
    this.nB = d.nB;
    g.position.set(this.ox, 0, this.oz);
    g.visible = false;
    if (d.I.length) {
      G.setAttribute('position', new THREE.BufferAttribute(d.P, 3));
      G.setAttribute('nr', new THREE.BufferAttribute(d.N, 4, true));
      G.setAttribute('uw', new THREE.BufferAttribute(d.W, 3));
      G.setIndex(new THREE.BufferAttribute(d.I, 1));
      G.boundingSphere = new THREE.Sphere(V(CS / 2, 0, CS / 2), CS);
      for (const k in G.attributes) {
        G.attributes[k].onUpload(function () {
          this.array = null;
        });
      }
      G.index.onUpload(function () {
        this.array = null;
      });
      const m = this.m = new THREE.Mesh(
        G,
        new THREE.ShaderMaterial({
          uniforms: { ...GU, uMos: { value: this.tex }, uSize: { value: CS } },
          vertexShader: CV,
          fragmentShader: CF,
        }),
      );
      m.frustumCulled = false;
      g.add(m);
      let top = .05;
      for (let i = 1; i < d.tall.length; i += 3) top = Math.max(top, d.tall[i]);
      this.box.max.y = top + .3;
    }
    if (d.park.length) g.add(this.p = parked(d.park));
    if (d.tall.length) {
      const L = [];
      for (let i = 0; i < d.tall.length; i += 3) {
        L.push({ p: V(d.tall[i], d.tall[i + 1], d.tall[i + 2]), c: [3, .25, .15], s: .011 });
      }
      g.add(this.l = glow(L, { min: 1.4, max: 16 }));
    }
    city.add(g);
  }
  drop() {
    if (this.g) {
      city.remove(this.g);
      this.m?.geometry.dispose();
      this.m?.material.dispose();
      this.tex?.dispose();
      this.p?.free();
      this.l?.geometry.dispose();
      this.l?.material.dispose();
      this.g =
        this.m =
        this.p =
        this.l =
        this.tex =
          null;
      this.up = false;
    }
    this.res.done = false;
  }
}
const cityAt = (x, y, far) => {
  const k = (far ? 's' : '') + x + '/' + y;
  let t = cityT.get(k);
  if (!t) cityT.set(k, t = new CityTile(x, y, far));
  return t;
};
function updateCity(cur) {
  if (!ofm) {
    if (fly.on && tick > ofmAsk) {
      ofmAsk = tick + 20;
      fetch('https://tiles.openfreemap.org/planet').then((r) => r.json()).then((j) => {
        ofm = j.tiles[0];
      }).catch(() => {});
    }
    return;
  }
  for (const t of cityOn) if (t.g) t.g.visible = false;
  cityOn = [];
  const near = new Set();
  let warm = false; // warm: 다음 장면의 건물을 한 장면에 하나씩 미리 올려 둔다
  const look = (c, cam, draw) => {
    if (c.y > 5.2) return;
    setFr(cam);
    const R = HQ ? (c.y < 1.4 ? 6 : 7.5) : 3.4,
      cx = Math.floor((c.x / WC + OX) * CN),
      cy = Math.floor((c.z / WC + OY) * CN),
      n = Math.ceil(R / CS),
      L = [];
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        const t = cityAt(cx + i, cy + j, false), d = boxDist({ ox: t.ox, oz: t.oz, size: CS }, c, .1);
        if (d < R && frus.intersectsBox(t.box)) L.push([d, t]);
      }
    }
    L.sort((a, b) => a[0] - b[0]);
    for (const [d, t] of L.slice(0, HQ ? 34 : 8)) {
      if (!t.res.done && !t.res.busy) t.sharp = HQ && d < 3.4; // 지붕 사진은 가까운 건물만 자세히 받는다
      if (!t.dem.ask(d + 2 + (draw ? 0 : 40)) || !t.res.ask(d * 1.3 + (draw ? 6 : 46)) || !t.g) continue;
      if (!draw) {
        if (!t.up && !warm && t.m) {
          warm = t.up = true;
          t.m.geometry.setDrawRange(0, 0);
          t.m.visible = t.g.visible = true;
          cityOn.push(t);
        }
        continue;
      }
      t.up = true;
      const h = 2.4 * Math.max(d, .2) / U.uPx.value * 1000, k = h > 45 ? 0 : h > 20 ? 1 : h > 10 ? 2 : 3;
      if (t.m) {
        t.m.geometry.setDrawRange(0, t.lod[k]);
        t.m.visible = t.lod[k] > 0;
      }
      if (t.p) t.p.visible = d < 5;
      t.g.visible = true;
      cityOn.push(t);
      near.add(t.x + '/' + t.y);
    }
  };
  look(camAbs, camT, true);
  if (busy < MAXJOBS) { for (const c of upNow) look(c.position, c, false); }
  setFr(camT);
  if (cur.s < 40 || cur.s > 440) {
    for (const [x, y] of SKYL) {
      if (near.has(x + '/' + y)) continue;
      const t = cityAt(x, y, true), d = Math.hypot(t.ox + CS / 2 - camAbs.x, t.oz + CS / 2 - camAbs.z);
      if (d > 46) continue;
      if (!t.dem.ask(d + 6) || !t.res.ask(d + 9) || !t.g || !frus.intersectsBox(t.box)) continue;
      t.g.visible = true;
      cityOn.push(t);
    }
  }
  const n = smooth(.35, .8, U.uLamp.value) * (.5 + .5 * Math.sin(U.uTime.value * 2.6));
  for (const t of cityOn) {
    if (t.l) {
      t.l.visible = n > .02;
      t.l.material.uniforms.uI.value = n;
    }
  }
  if (frame % 50 === 7) {
    for (const [k, t] of cityT) {
      if (t.res.used < tick - 25 && !t.res.busy) {
        t.drop();
        cityT.delete(k);
      }
    }
  }
}
