// ---------------------------------------------------------------------
//  지형: 실제 고도(AWS Terrain Tiles) + 위성사진(map/ 의 센티넬-2 지도, 일본은 국토지리원 항공사진을 더함) + 야경(NASA Black Marble)
// ---------------------------------------------------------------------
const GSI = 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', JAPAN = merX(131);
// 브라우저는 이 서버에서 한 주소에 6개씩만 받을 수 있다. 같은 저장소의 공식 주소 네 곳으로 나눠 묻는다
const DEM_AT = [
  's3.amazonaws.com/elevation-tiles-prod',
  's3.us-east-1.amazonaws.com/elevation-tiles-prod',
  'elevation-tiles-prod.s3.amazonaws.com',
  'elevation-tiles-prod.s3.us-east-1.amazonaws.com',
];
const DEM = (z, x, y) => `https://${DEM_AT[(x + y * 2) % 4]}/terrarium/${z}/${x}/${y}.png`;
const NGT = (z, x, y) =>
  `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${z}/${y}/${x}.png`;
const terrain = new THREE.Group();
world.add(terrain);
const jobs = new Set();
let busy = 0, frame = 0, tick = 0, netOK = 0, netBad = 0;
const MAXJOBS = 30, MAXTILES = HQ ? 950 : 300; // MAXTILES: 그래픽카드에 올려 둘 사진 수(256×256 기준)
function pump() {
  if (busy >= MAXJOBS || !jobs.size) return;
  const list = [];
  for (const j of jobs) {
    if (j.want < frame - 3) {
      jobs.delete(j);
      j.queued = false;
    } else list.push(j);
  }
  list.sort((a, b) => a.prio - b.prio);
  for (const j of list) {
    if (busy >= MAXJOBS) break;
    jobs.delete(j);
    busy++;
    j.run().finally(() => {
      busy--;
      j.queued = false;
    });
  }
}
async function bitmap(url) {
  for (const wait of [400, 1500, 4000, 0]) {
    try {
      const r = await fetch(url, { mode: 'cors' });
      if (r.status === 404) break;
      if (!r.ok) throw 0;
      const b = await createImageBitmap(await r.blob());
      netOK++;
      return b;
    } catch {
      if (wait) await new Promise((r) => setTimeout(r, wait));
    }
  }
  netBad++;
  return null;
}
// 자원 하나(위성·고도·야경 타일)를 필요할 때 한 번만 받는다
class Res {
  constructor(load) {
    this.load = load;
    this.done = false;
    this.queued = false;
    this.want = -9;
    this.prio = 0;
    this.used = 0;
  }
  ask(prio) {
    this.used = tick;
    if (this.done) return true;
    this.prio = this.want === frame ? Math.min(this.prio, prio) : prio; // 여러 칸이 함께 쓰는 자료는 가장 급한 칸의 순서를 따른다
    this.want = frame;
    if (!this.queued && !this.busy) {
      this.queued = true;
      jobs.add(this);
    }
    return false;
  }
  async run() {
    this.busy = true;
    await this.load(this);
    this.done = true;
    this.busy = false;
  }
}
const flatPix = (r, g, b, srgb) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};
const NO_SAT = flatPix(70, 86, 62, true), NO_NIGHT = flatPix(0, 0, 0, true);
const NO_DEM = new THREE.DataTexture(
  new Uint16Array([THREE.DataUtils.toHalfFloat(-60)]),
  1,
  1,
  THREE.RedFormat,
  THREE.HalfFloatType,
);
NO_DEM.needsUpdate = true;
function imgTex(bm, aniso) {
  const t = new THREE.Texture(bm);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  t.onUpdate = () => {
    bm.close?.();
    t.onUpdate = null;
  };
  return t;
}
// 그림을 그래픽카드에 한꺼번에 올리면 화면이 멈칫한다. 줄을 세워 한 장면에 조금씩 올린다
const upq = [], upload = (t) => new Promise((r) => upq.push([t, r]));
function flushUploads() {
  const t0 = performance.now();
  for (let n = 0; upq.length && n < (HQ ? 10 : 4) && (n < 2 || performance.now() - t0 < 3); n++) {
    const [t, r] = upq.shift();
    renderer.initTexture(t);
    r();
  }
}
const FL = !!gl.getExtension('OES_texture_float_linear');
const dems = new Map(), nights = new Map(), sats = new Set();
function demRes(z, x, y) {
  const key = z + '/' + x + '/' + y;
  let r = dems.get(key);
  if (!r) {
    dems.set(
      key,
      r = new Res(async (r) => {
        r.tex = NO_DEM;
        r.max = 0;
        const sz = WC / 2 ** z,
          ox = (x / 2 ** z - OX) * WC,
          oz = (y / 2 ** z - OY) * WC,
          a = APS.find((a) => a.x > ox - 7 && a.x < ox + sz + 7 && a.z > oz - 7 && a.z < oz + sz + 7);
        try {
          const d = await work('dem', { u: DEM(z, x, y), ox, oz, sz, z, near: a && [a.x, a.z], hf: !FL });
          netOK++;
          r.h = d.h;
          r.max = d.max;
          const t = r.tex = new THREE.DataTexture(
            d.H || d.h,
            256,
            256,
            THREE.RedFormat,
            FL ? THREE.FloatType : THREE.HalfFloatType,
          );
          t.minFilter = t.magFilter = THREE.LinearFilter;
          t.needsUpdate = true;
          await upload(t);
        } catch {
          netBad++;
        }
      }),
    );
  }
  return r;
}
function nightRes(z, x, y) {
  const key = z + '/' + x + '/' + y;
  let r = nights.get(key);
  if (!r) {
    nights.set(
      key,
      r = new Res(async (r) => {
        const bm = await bitmap(NGT(z, x, y));
        r.tex = bm ? imgTex(bm, 4) : NO_NIGHT;
        if (bm) await upload(r.tex);
      }),
    );
  }
  return r;
}
// map/ 의 그림은 한 장이 512×512 라서 지형 타일 넷(2×2)을 덮는다. 항로에서 먼 곳은 성긴 단계까지만 있으니, 있는 것 가운데 가장 자세한 그림을 쓴다.
// 일본 땅을 가까이(14단계 이상) 볼 때는 거기에 항공사진을 더해 새로 만든다
const PACK = new Set();
for (const [z, rows] of Object.entries(JSON.parse('/*MAP_LIST*/'))) {
  for (const row of rows.split(' ')) {
    const [y, xs] = row.split(':');
    for (const r of xs.split(',')) {
      const [a, b = a] = r.split('-').map(Number);
      for (let x = a; x <= b; x++) PACK.add(`${z}/${x}-${y}`);
    }
  }
}
const packAt = (z, x, y) => {
    while (z > 4 && !PACK.has(`${z}/${x}-${y}`)) {
      z--;
      x >>= 1;
      y >>= 1;
    }
    return [z, x, y];
  },
  packUrl = (z, x, y) => `${HOME}map/${z}/${x}-${y}.webp`;
const mapCut = (z, x, y) => {
  const [l, X, Y] = packAt(z, x, y), k = z - l;
  return { u: packUrl(l, X, Y), k, i: x - (X << k), j: y - (Y << k) };
}; // 14단계 타일이 그 그림의 어느 조각인지
// 한 장을 끝내 못 받으면 한 단계 성긴 그림에서 그 자리를 오려 키워 쓴다
async function packImg(z, x, y) {
  for (let k = 0; z - k > 3; k++) {
    const X = x >> k, Y = y >> k, b = PACK.has(`${z - k}/${X}-${Y}`) && await bitmap(packUrl(z - k, X, Y));
    if (!b) continue;
    if (!k) return b;
    const w = b.width / 2 ** k,
      c = await createImageBitmap(b, (x - (X << k)) * w, (y - (Y << k)) * w, w, w, {
        resizeWidth: 512,
        resizeHeight: 512,
        resizeQuality: 'high',
      });
    b.close();
    return c;
  }
  return null;
}
const photos = new Map();
function satRes(z, x, y, air) { // air: 항공사진을 더한 256×256 그림
  const key = (air ? 'a' : '') + z + '/' + x + '-' + y;
  let r = photos.get(key);
  if (!r) {
    photos.set(
      key,
      r = new Res(async (r) => {
        let bm = null;
        if (!air) bm = await packImg(z, x, y);
        else {
          const X = x >> z - 14, Y = y >> z - 14;
          try {
            bm = await work('sat', { map: mapCut(14, X, Y), gsi: GSI, z, x, y }, X * 5 + Y * 3);
            netOK++;
          } catch {
            netBad++;
          }
        }
        r.tex = bm ? imgTex(bm, HQ ? 8 : 4) : NO_SAT;
        sats.add(r);
        if (bm) await upload(r.tex);
      }),
    );
    r.z = z;
    r.w = air ? 1 : 4;
    r.tiles = new Set();
    r.drop = () => {
      for (const t of r.tiles) t.hide();
      if (r.tex !== NO_SAT) r.tex?.dispose();
      r.done = false;
      r.tex = null;
      sats.delete(r);
    };
  }
  return r;
}
function groundRaw(x, z) { // 그 자리의 실제 고도(m). 아직 모르면 0
  const u = x / WC + OX, v = z / WC + OY;
  for (let k = 12; k >= 4; k--) {
    const n = 2 ** k, tx = Math.floor(u * n), ty = Math.floor(v * n), r = dems.get(k + '/' + tx + '/' + ty);
    if (r?.h) return r.h[Math.min(255, (v * n - ty) * 256 | 0) * 256 + Math.min(255, (u * n - tx) * 256 | 0)];
  }
  return 0;
}
const groundAt = (x, z) => Math.max(0, groundRaw(x, z)) * EXAG / 1000;
const gridN = (n) => { // 타일들이 함께 쓰는 격자 + 틈을 가리는 치마
  const p = [], ix = [], row = n + 3;
  for (let j = -1; j <= n + 1; j++) {
    for (let i = -1; i <= n + 1; i++) p.push(clamp(i / n), (i < 0 || j < 0 || i > n || j > n) ? 1 : 0, clamp(j / n));
  }
  for (let j = 0; j < n + 2; j++) {
    for (let i = 0; i < n + 2; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      ix.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  return g;
};
const grids = (HQ ? [32, 24, 16, 8] : [24, 16, 12, 8]).map(gridN), gridOf = (z) => grids[clamp(z - 14, 0, 3)]; // 고도 자료는 z12 까지라서 그보다 가까운 타일은 성긴 격자로도 똑같다

// ---------------------------------------------------------------------
//  바다: 파도의 기울기를 이어 붙는 무늬로 만들어 네 가지 크기로 겹친다.
//  멀어서 뭉개지는 파도는 거칠기로 바꿔서, 햇빛 윤슬의 넓이가 실제처럼 나온다
// ---------------------------------------------------------------------
const slopeRT = new THREE.WebGLRenderTarget(512, 512, {
  type: HF,
  minFilter: THREE.LinearMipmapLinearFilter,
  magFilter: THREE.LinearFilter,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  generateMipmaps: true,
  depthBuffer: false,
  anisotropy: 4,
});
{
  const r = rng(2024), w = [];
  for (let i = 0; i < 72; i++) {
    const k = 3 * 2 ** (4.3 * (i + r()) / 72), a = .9 + (r() + r() + r() - 1.5) * 1.5;
    w.push(
      new THREE.Vector4(
        Math.round(k * Math.cos(a)) || 1,
        Math.round(k * Math.sin(a)) || 1,
        r() * 6.283,
        .75 + .5 * r(),
      ),
    );
  }
  pass(
    FS(
      { uW: { value: w } },
      `uniform vec4 uW[72]; void main(){ vec2 s=vec2(0.); float n=0.; for(int i=0;i<72;i++){ vec4 w=uW[i]; float p=6.2831853*dot(w.xy,vUv)+w.z,q=.5+.5*sin(p); s+=normalize(w.xy)*w.w*cos(p)*mix(.65,1.5,q*q); n+=w.w*w.w*.5; } s/=sqrt(n); o0=vec4(s,s*s); }`,
    ),
    slopeRT,
  );
  renderer.setRenderTarget(null);
}
const SEA = [[4.1, .3, .030, .0004], [.62, -.5, .062, .0018], [.094, 1.1, .095, .0042], [.0127, 2.2, .092, .011]]; // [무늬 한 변 km, 방향, 기울기, 흐르는 속도 km/s]
const uSo = { value: SEA.map(() => new THREE.Vector4()) }, uSl = { value: slopeRT.texture };
function updateSea(now) { // 원점이 움직여도 물결이 튀지 않게 무늬의 시작점을 정밀하게 맞춘다
  const f = (v) => v - Math.floor(v), t = now * .001;
  SEA.forEach(([L, a, , v], i) => {
    const c = Math.cos(a), s = Math.sin(a), x = (c * O.x - s * O.z) / L, y = (s * O.x + c * O.z) / L;
    uSo.value[i].set(
      f(x + t * v / L),
      f(y + t * v * .3 / L),
      f(x * 1.37 - t * v * .8 / L),
      f(y * 1.37 + t * v * .5 / L),
    );
  });
}
const SHADOWF = /* glsl */ `
uniform sampler2D uCs; uniform vec4 uCsM; uniform float uCsOn; uniform sampler2D uPs; uniform mat4 uPsM; uniform vec4 uPsC;
float cloudSh(vec2 a,float h){ if(uCsOn<.5) return 1.; vec2 q=a+uSun.xz/max(uSun.y,.07)*(2.4-h)-uCsM.xy; vec2 u=q/uCsM.z; float f=max(abs(u.x),abs(u.y)); vec2 uv=f<.485?vec2((u.x+.5)*.5,u.y+.5):vec2((clamp(q.x/uCsM.w,-.495,.495)+.5)*.5+.5,clamp(q.y/uCsM.w,-.495,.495)+.5); return texture2D(uCs,uv).r; }
float upd(vec4 v){ return dot(v,vec4(1.,1./255.,1./65025.,1./16581375.)); }
float planeSh(vec3 p){ float D=dot(uPsC.xyz-p,uSun); if(D<0.||D>1.4||uPsC.w<.5) return 1.; vec4 s=uPsM*vec4(p,1.); vec2 u=s.xy/s.w; float r=.00465*D/.054; if(any(greaterThan(abs(u-.5),vec2(.5+r)))) return 1.; float k=0.,a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)*6.283; for(int i=0;i<12;i++){ float q=sqrt((float(i)+.5)/12.),t=a+float(i)*2.39996; vec2 w=u+q*max(r,.0006)*vec2(cos(t),sin(t)); vec4 c=texture2D(uPs,w); k+=(any(greaterThan(abs(w-.5),vec2(.5)))||c.r>.9999)?1.:0.; } return k/12.; }
`;
const SEAF = /* glsl */ `
uniform sampler2D uSl; uniform vec4 uSo[4]; uniform vec3 uSunG,uAmbG,uMoon; uniform float uMoonLit,uMoonOn;
const vec4 SG=vec4(${SEA.map((s) => s[2].toFixed(4)).join(',')});
vec3 seaL(vec2 p,vec2 ab,vec3 vd,float D,float sh,float dep,vec3 alb){
  float gu=.62+.75*fbm(ab*.16+4.)+.35*(vn(ab*vec2(.9,2.3))-.5), var=.0016; vec2 s=vec2(0.); float cr=0.;
  ${
  SEA.map(([L, a], i) =>
    `{ vec2 u=vec2(${Math.cos(a).toFixed(5)}*p.x-(${Math.sin(a).toFixed(5)})*p.y,${Math.sin(a).toFixed(5)}*p.x+(${
      Math.cos(a).toFixed(5)
    })*p.y)/${
      L.toFixed(4)
    }; vec4 A=texture2D(uSl,u+uSo[${i}].xy),B=texture2D(uSl,u*1.37+uSo[${i}].zw); vec2 m=(A.xy+B.xy)*.7071; m=vec2(${
      Math.cos(a).toFixed(5)
    }*m.x+(${Math.sin(a).toFixed(5)})*m.y,-(${Math.sin(a).toFixed(5)})*m.x+${
      Math.cos(a).toFixed(5)
    }*m.y); float v=max(A.z+A.w-dot(A.xy,A.xy),0.)+max(B.z+B.w-dot(B.xy,B.xy),0.); s+=m*SG[${i}]; var+=v*.5*SG[${i}]*SG[${i}]; ${
      i === 2 ? 'cr=dot(m,vec2(.7));' : ''
    } }`
  ).join('\n  ')
}
  s*=gu; var*=gu*gu; vec3 n=normalize(vec3(-s.x,1.,-s.y)); float c=clamp(-dot(vd,n),.001,1.), sg=sqrt(var);
  float F=.02+.98*pow(1.-c,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  vec3 r=reflect(vd,n); r.y=abs(r.y); r=normalize(r+vec3(0.,.55*sg+.01,0.)); vec3 sky=skyL(r)*(.8+.2*sh);
  // 물빛: 동해는 짙은 파랑, 오사카만은 청록, 서해는 탁한 녹색
  vec3 w=mix(vec3(.010,.030,.066),vec3(.018,.058,.074),smoothstep(230.,330.,ab.x)); w=mix(w,vec3(.062,.088,.074),smoothstep(-375.,-415.,ab.x));
  w=mix(w,vec3(min(alb.r,alb.g*.97),alb.gb)*.85,.8*smoothstep(.085,.21,dot(alb,vec3(.3,.6,.1)))); vec3 E=uSunG*sh*max(uSun.y,0.)+uAmbG; vec3 col=w*E*.3183*(1.-F)+sky*F;
  vec3 H=normalize(uSun-vd); vec2 hs=-H.xz/max(H.y,.05)-s; float k=exp(-dot(hs,hs)/var)/(3.14159*var), Fs=.02+.98*pow(1.-clamp(dot(H,uSun),0.,1.),5.);
  col+=uSunG*sh*smoothstep(-.012,.01,uSun.y)*min(k*Fs/(4.*H.y*H.y*H.y*H.y*max(-vd.y+.45*sg,.05)),46.);
  if(uMoonOn*uNight>.01){ H=normalize(uMoon-vd); hs=-H.xz/max(H.y,.05)-s; k=exp(-dot(hs,hs)/var)/(3.14159*var); col+=vec3(.55,.64,.85)*uMoonOn*uMoonLit*uNight*min(k*.05/max(-vd.y+.45*sg,.05),3.)*.11; }
  float fo=smoothstep(1.55,2.2,cr*gu+.5*(vn(ab*60.)-.5))*smoothstep(9.,2.,D)*.55; col=mix(col,.62*E*.3183*vec3(1.),fo); return col; }
`;
const TV = /* glsl */ `
uniform float uSize; uniform vec3 uDST,uCam,uOrg,uAp[2]; uniform sampler2D uDem; varying vec2 vUv; varying vec3 vW;
void main(){ vUv=position.xz; float h=max(texture2D(uDem,clamp(vUv*uDST.x+uDST.yz,vec2(.002),vec2(.998))).r,0.); vec2 ab=(modelMatrix*vec4(vUv.x*uSize,0.,vUv.y*uSize,1.)).xz+uOrg.xz; h=mix(h,1.6,1.-smoothstep(2.3,3.6,min(distance(ab,uAp[0].xy),distance(ab,uAp[1].xy))));
  vec4 w=modelMatrix*vec4(vUv.x*uSize,h*${(EXAG / 1000).toFixed(6)}-position.y*uSize*.04,vUv.y*uSize,1.); vW=w.xyz;
  float d=distance(w.xz,uCam.xz); w.y-=d*d/${(2 * EARTH).toFixed(1)}; gl_Position=projectionMatrix*viewMatrix*w; }`;
const TF = /* glsl */ `${SKYF}${APF}${NOISE}${SHADOWF}${SEAF}
uniform sampler2D uSat,uDem,uNgt; uniform vec3 uDST,uNST,uSST,uCam,uOrg; uniform float uDTex,uTime,uSnow,uTx,uWin,uLamp; uniform vec3 uAp[2]; uniform vec4 uBr[2],uAx[2];
varying vec2 vUv; varying vec3 vW;
float dem(vec2 u){return texture2D(uDem,u).r;}
float lamp(vec2 p,float dens,float fw,float rw,float K){ // 칸마다 하나씩 켜지는 불빛. 멀어지면 같은 평균 밝기로 이어진다
  vec2 i=floor(p),f=fract(p),r=h22(i); float on=step(1.-dens,h12(i+7.)); float R=max(rw,fw*.75); float v=on*smoothstep(R,0.,length(f-.2-.6*r))*min(K/(R*R),3.4);
  return mix(v,dens*K,smoothstep(.3,.8,fw)); }
void main(){
  vec2 du=clamp(vUv*uDST.x+uDST.yz,vec2(.002),vec2(.998)),ab=vW.xz+uOrg.xz; float e=1./256.;
  vec2 a=max(du-e,vec2(.002)),b=min(du+e,vec2(.998)); float h=dem(du);
  vec2 g=vec2(dem(vec2(b.x,du.y))-dem(vec2(a.x,du.y)),dem(vec2(du.x,b.y))-dem(vec2(du.x,a.y)))/max(b-a,vec2(1e-4))*${
  (EXAG / 1000).toFixed(6)
}/uDTex;
  float da=min(distance(ab,uAp[0].xy),distance(ab,uAp[1].xy)); if(h<1.) g*=0.; g*=smoothstep(2.3,3.6,da);
  vec3 n=normalize(vec3(-g.x,1.,-g.y)), view=vW-vec3(uCam.x,0.,uCam.z); float dist=length(view.xz); view.y=-uCam.y+max(vW.y,0.)-dist*dist/${
  (2 * EARTH).toFixed(1)
}; float D=length(view); vec3 vd=view/D;
  vec2 su=vUv*uSST.x+uSST.yz; vec3 alb=texture2D(uSat,su).rgb; float lum=dot(alb,vec3(.3,.6,.1));
  vec2 lx=dFdx(su)*vec2(textureSize(uSat,0)),ly=dFdy(su)*vec2(textureSize(uSat,0)); float ml=max(.25*log2(max(dot(lx,lx)*dot(ly,ly),1e-12)),0.);   // 흐린 색은 뭉갠 단계를 바로 읽어 싸게 얻는다
  float ap=1.-smoothstep(1.8,3.,da); vec3 s3=textureLod(uSat,su,ml+(uTx<.012?4.:3.)).rgb;
  float blue=smoothstep(-.002,.014,s3.b-s3.r*1.02)*smoothstep(.16,.06,dot(s3,vec3(.3,.6,.1)));
  float dry=0.; if(ap>0.) for(int i=0;i<2;i++){ vec2 p=ab-uAp[i].xy; vec4 x=uAx[i]; float cr=dot(p,vec2(-x.y,x.x)),lo=min(x.z,-.17),hi=max(x.z,.17); dry=max(dry,smoothstep(.02,-.02,max(abs(dot(p,x.xy))-x.w,max(cr-hi,lo-cr)))); }
  // 고도가 0 근처인 곳은 위성사진이 밝으면 땅(매립지·갯벌·방파제)으로 본다. 모형 다리 밑의 사진 속 다리는 지운다
  float br=1.; for(int i=0;i<2;i++){ vec2 pa=ab-uBr[i].xy,ba=uBr[i].zw; br=min(br,smoothstep(.1,.16,length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)))); }
  float water=mix(smoothstep(1.3,.2,h)*mix(1.,mix(1.,smoothstep(.36,.2,lum),smoothstep(-8.,-.5,h)),br),smoothstep(1.2,-1.2,h)*mix(1.,blue,.85),ap);
  // 간사이공항 섬은 고도 자료가 옛날 것이라, 둘레 바다는 위성사진 색으로 가린다
  vec3 sc=textureLod(uSat,su,ml+2.).rgb; float cw=smoothstep(1.35,1.75,max(sc.g,sc.b)/max(sc.r,.004)); water=max(water,(1.-ap)*smoothstep(4.5,1.5,h)*cw*smoothstep(.13,.085,dot(sc,vec3(.3,.6,.1)))); water=max(water,(1.-smoothstep(5.5,7.,distance(ab,uAp[0].xy)))*smoothstep(1.12,1.3,max(sc.g,sc.b)/max(sc.r,.004))*smoothstep(.17,.1,dot(sc,vec3(.3,.6,.1)))); water*=1.-dry;
  float sh=cloudSh(ab,max(vW.y,0.)), ps=D<2.5?planeSh(vW):1.; vec3 col=vec3(0.);
  if(water<.997){
    // 위성사진에 가까운 곳의 잔무늬를 더한다. 사진 한 점보다 화면이 촘촘할 때만 보인다
    float mg=smoothstep(.55,2.2,uTx/max(length(fwidth(vW.xz)),1e-6)); if(mg>.01){ vec2 q=ab*1000.; float k=vn(vUv*uTx*0.+q*.55)*.5+vn(q*1.9)*.3+vn(q*6.3)*.2; alb*=1.+mg*(k-.5)*.42; }
    { float cool=ap*smoothstep(.0,.03,max(alb.g,alb.b)-alb.r); alb=mix(alb,lum*vec3(1.03,1.,.95),cool*.75); } if(uWin>.01){ float vg=smoothstep(.02,.30,(alb.g-max(alb.r,alb.b))/max(lum,.012)); alb=mix(alb,lum*vec3(1.26,.98,.66),uWin*vg*mix(.50,.70,smoothstep(-40.,-190.,ab.x))*(.45+.9*(vn(ab*1.3)*.6+vn(ab*4.1)*.4))); } alb=max(mix(vec3(lum),alb,1.06),0.)*vec3(1.30,1.22,1.10);
    if(h>uSnow*1000.-420.){ float snow=smoothstep(uSnow,uSnow+.35,h/1000.+(vn(ab*3.)-.5)*.35+(fbm(ab*1.1)-.5)*.3)*smoothstep(.35,.8,n.y); { float rk=vn(ab*26.)*.5+vn(ab*71.)*.3+fbm(ab*9.)*.4; snow*=smoothstep(.16,.62,snow*.75+rk*.45); } alb=mix(alb,vec3(.80,.84,.90),snow*(.62+.34*smoothstep(.03,.12,lum))); }
    float nl=max(dot(n,uSun),0.); vec3 E=uSunG*sh*ps*nl+uAmbG*(.45+.55*n.y)*(.35+.65*ps); vec3 land=alb*E*.3183*1.28;
    land+=alb*uMoonOn*uMoonLit*uNight*vec3(.1,.13,.2)*max(dot(n,uMoon),0.)*1.7; col=land; }
  if(water>.003){ vec3 s=seaL(vW.xz,ab,vd,D,sh*ps,h,sc); col=mix(col,s,water); }
  // 도시 불빛
  if(uLamp>.02){
    vec3 nt=texture2D(uNgt,vUv*uNST.x+uNST.yz).rgb; float L=clamp((nt.r-nt.b*.35-.02)*1.5,0.,1.); vec2 q=ab; float fw=length(fwidth(vW.xz));
    if(L>.004){ float L2=L*(1.-ap*smoothstep(6.,2.,D))*(.22+.78*smoothstep(.06,.26,lum))*(.12+.88*smoothstep(.8,.97,n.y))*(1.-water), den=clamp(L2*1.15,0.,.85);
      float p=lamp(q*1.6,den*.7,fw*1.6,.018,.02)+lamp(q*5.,den*.8,fw*5.,.04,.013)+lamp(q*15.+3.,den*.9,fw*15.,.075,.011)+lamp(mat2(.8,.6,-.6,.8)*q*36.,den*.85,fw*36.,.11,.009);
      vec3 tint=mix(vec3(1.,.56,.22),vec3(1.,.84,.62),h12(floor(q*5.))); tint=mix(tint,vec3(.75,.88,1.),step(.86,h12(floor(q*15.+3.)+5.))*.8);
      col+=(tint*p*(.5+2.2*L2)*3.4+vec3(1.,.58,.28)*L2*(.03+L2)*.11)*uLamp*uLamp*(1.6-.6*uLamp); } }
  col=aerial(col,D); col=mix(col,skyL(vd),smoothstep(300.,430.,dist));
  gl_FragColor=vec4(col,0.);
}`;
const BRU = {
  value: [[34.6035, 135.0097, 34.6303, 135.0324], [37.41759, 126.55871, 37.40991, 126.57431]].map(([a, b, c, d]) =>
    new THREE.Vector4(toX(b), toZ(a), toX(d) - toX(b), toZ(c) - toZ(a))
  ),
};
const APU = { value: APS.map((a) => V(a.x, a.z, 0)) };
const APX = {
  value: APS.map((a, i) => {
    const dx = a.b.x - a.a.x,
      dz = a.b.z - a.a.z,
      L = Math.hypot(dx, dz),
      T = [[34.4347, 135.2440, 1.02], [37.4492, 126.4510, .3]][i];
    return new THREE.Vector4(
      dx / L,
      dz / L,
      Math.sign((toZ(T[0]) - a.z) * dx - (toX(T[1]) - a.x) * dz) * T[2],
      L / 2 + .1,
    );
  }),
}; // 방향, 터미널 쪽 너비, 길이의 반
const uPs = { value: flatPix(255, 255, 255) },
  uPsM = { value: new THREE.Matrix4() },
  uPsC = { value: new THREE.Vector4() }; // 비행기 그림자
const GU = { ...U, uAp: APU, uAx: APX, uBr: BRU, uSl, uSo, uPs, uPsM, uPsC };
// 재질 하나를 모든 타일이 함께 쓴다. 그리기 직전에 그 타일의 값으로 바꿔 끼운다
const tileMat = new THREE.ShaderMaterial({
    vertexShader: TV,
    fragmentShader: TF,
    uniforms: {
      ...GU,
      uSize: { value: 1 },
      uTx: { value: 1 },
      uDST: { value: V(1, 0, 0) },
      uNST: { value: V(1, 0, 0) },
      uSST: { value: V(1, 0, 0) },
      uDTex: { value: 1 },
      uSat: { value: NO_SAT },
      uDem: { value: NO_DEM },
      uNgt: { value: NO_NIGHT },
    },
  }),
  TM = tileMat.uniforms;
let firstTile = true;
scene.onBeforeRender = () => {
  firstTile = true;
};
class Tile {
  constructor(z, x, y) {
    this.z = z;
    this.x = x;
    this.y = y;
    this.size = WC / 2 ** z;
    this.ox = (x / 2 ** z - OX) * WC;
    this.oz = (y / 2 ** z - OY) * WC;
    this.kids = null;
    const jp = (x + .5) / 2 ** z > JAPAN,
      air = jp && z > 13,
      [sz, sx, sy] = air ? [z, x, y] : packAt(z - 1, x >> 1, y >> 1),
      ms = 2 ** (z - sz);
    this.sat = satRes(sz, sx, sy, air);
    this.sst = V(1 / ms, (x % ms) / ms, (y % ms) / ms);
    this.stx = WC / 2 ** sz / (air ? 256 : 512);
    const dz = clamp(z - (z < 12 ? 2 : 1), 5, 12), /* 먼 산은 한 단계 더 성긴 고도로 충분하다 */ k = z - dz, m = 2 ** k;
    this.dem = demRes(dz, x >> k, y >> k);
    this.dst = V(1 / m, (x % m) / m, (y % m) / m);
    this.dsz = WC / 2 ** dz;
    const nz = Math.min(z, 8), k2 = z - nz, m2 = 2 ** k2;
    this.ngt = nightRes(nz, x >> k2, y >> k2);
    this.nst = V(1 / m2, (x % m2) / m2, (y % m2) / m2);
    const cx = this.ox + this.size / 2,
      cz = this.oz + this.size / 2,
      da = Math.min(
        ...APS.map((a) =>
          Math.hypot(Math.max(0, Math.abs(a.x - cx) - this.size / 2), Math.max(0, Math.abs(a.z - cz) - this.size / 2))
        ),
      );
    this.nearA = da < 7;
    this.maxZ = !jp ? 16 : da < 2.3 ? 18 : da < 6 ? 17 : 16;
    this.box = new THREE.Box3();
  }
  // 둘레 2×2칸에서 가장 높은 곳(m). 아직 모르면 높은 산이 있다고 친다. 먼 타일의 고도 그림은 4×4칸을 덮으므로 그 가운데 제자리만 본다
  hi() {
    const r = this.dem;
    if (!r.done) return 2000;
    if (!r.h || this.z > 11 || this.dst.x > .3) return r.max;
    if (this.top === undefined) {
      const a = (this.x >> 1 & 1) * 128, b = (this.y >> 1 & 1) * 128;
      let m = 0;
      for (let j = b; j < b + 128; j++) for (let i = a; i < a + 128; i++) m = Math.max(m, r.h[j * 256 + i]);
      this.top = m;
    }
    return this.top;
  }
  ready(prio) {
    const a = this.sat.ask(prio), b = this.dem.ask(prio - .01);
    return a && b;
  }
  show() {
    if (!this.mesh) {
      this.mesh = new THREE.Mesh(gridOf(this.z), tileMat);
      this.mesh.frustumCulled = false;
      this.mesh.onBeforeRender = () => {
        TM.uSize.value = this.size;
        TM.uTx.value = this.stx;
        TM.uSST.value = this.sst;
        TM.uDST.value = this.dst;
        TM.uNST.value = this.nst;
        TM.uDTex.value = this.dsz;
        TM.uSat.value = this.sat.tex;
        TM.uDem.value = this.dem.tex || NO_DEM;
        TM.uNgt.value = this.ngt.done ? this.ngt.tex : NO_NIGHT;
        if (firstTile) firstTile = false;
        else tileMat.uniformsNeedUpdate = true;
      };
      this.mesh.position.set(this.ox, 0, this.oz);
      this.mesh.updateMatrix();
      this.mesh.matrixAutoUpdate = false;
      terrain.add(this.mesh);
    }
    if (skyNow.sunAlt < 12 || fly.t > 5100) this.ngt.ask(this.z); // 도시 불빛 지도는 해가 기울 때와, 하늘이 밤으로 바뀌는 도착 장면에서만 받는다
    this.sat.tiles.add(this);
    this.mesh.visible = true;
    shown.push(this);
  }
  hide() {
    if (this.mesh) {
      terrain.remove(this.mesh);
      this.mesh = null;
    }
  }
}
let shown = [];
const roots = [];
for (let x = 26; x <= 28; x++) for (let y = 11; y <= 13; y++) roots.push(new Tile(5, x, y));
const frus = new THREE.Frustum(), pm = new THREE.Matrix4();
let detail = 4;
const boxDist = (t, c, top) => {
  const dx = Math.max(t.ox - c.x, 0, c.x - t.ox - t.size),
    dz = Math.max(t.oz - c.z, 0, c.z - t.oz - t.size),
    dy = Math.max(c.y - top, 0);
  return Math.hypot(dx, dy, dz);
};
const topOf = (t) => t.hi() * EXAG / 1000;
// 지평선: 지구가 둥글어서, 눈높이 h 에서 높이 top 인 땅은 √(2Rh) + √(2R·top) 보다 멀면 가려진다. 보이지 않는 땅은 받지 않는다
const horizon = (h, top) =>
  Math.min(440, Math.sqrt(2 * EARTH * Math.max(h, .002)) + Math.sqrt(2 * EARTH * Math.max(top, 0)) + 2);
function inView(t, c, top, d) {
  if (d > horizon(c.y, top)) return false;
  const far = d + t.size * 1.42;
  t.box.min.set(t.ox, -far * far / (2 * EARTH) - t.size * .04, t.oz);
  t.box.max.set(t.ox + t.size, top, t.oz + t.size);
  return frus.intersectsBox(t.box);
}
// 넓은 바다는 잘게 나눌 필요가 없고, 멀수록 공기에 흐려지므로 성기게 둔다
const finer = (t, d) =>
  t.z < t.maxZ && !(t.hi() < 1 && !t.nearA && t.z >= 9) && d < t.size * detail * (1 - .42 * smooth(35, 150, d));
const kidsOf = (t) =>
  t.kids || (t.kids = [0, 1, 2, 3].map((i) => new Tile(t.z + 1, t.x * 2 + (i & 1), t.y * 2 + (i >> 1))));
// 고도는 미국에 있는 서버에서 온다. 한 단계가 도착한 뒤에 다음 단계를 물으면 왕복만 몇 초가 걸리므로,
// 첫 화면이나 건너뛴 장면에 쓸 고도는 그 풍경이 다 나올 때까지(hurry) 모든 단계를 한꺼번에 묻는다
let hurry = true;
function scout(t, c) {
  const top = topOf(t), d = boxDist(t, c, top);
  if (!inView(t, c, top, d)) return;
  t.dem.ask(t.z < 12 ? 0 : d / t.size);
  if (t.z < 13 && finer(t, d)) { for (const k of kidsOf(t)) scout(k, c); }
}
function visit(t, c, draw) {
  const top = topOf(t), d = boxDist(t, c, top);
  if (!inView(t, c, top, d)) return;
  const pr = draw ? 0 : 60;
  if (finer(t, d)) {
    let all = true;
    for (const k of kidsOf(t)) {
      const kt = topOf(k), kd = boxDist(k, c, kt);
      if (inView(k, c, kt, kd) && !k.ready(kd / k.size + pr)) all = false;
    }
    if (all) {
      for (const k of t.kids) visit(k, c, draw);
      return;
    }
    if (draw) waiting++;
  }
  if (t.ready(d / t.size + pr)) { if (draw) t.show(); }
  else if (draw) waiting++;
}
const camT = new THREE.PerspectiveCamera(),
  setFr = (cam) => {
    cam.updateMatrixWorld();
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    frus.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  };
let swept = 0, waiting = 0; // waiting: 지금 화면에 필요한데 아직 도착하지 않은 타일 수
function updateTerrain(next) { // next: 곧 보일 장면의 카메라들(절대좌표). 미리 받아 둔다
  frame++;
  tick = performance.now() * .001;
  for (const t of shown) t.mesh && (t.mesh.visible = false);
  shown = [];
  waiting = 0;
  camT.copy(camera, false);
  camT.position.copy(camAbs);
  setFr(camT);
  detail = detOf(camera, camAbs.y);
  for (const r of roots) visit(r, camAbs, true);
  if (hurry) {
    for (const r of roots) scout(r, camAbs);
    hurry = frame < 12 || waiting > 0;
  }
  if (busy < MAXJOBS) {
    for (const n of next) {
      setFr(n);
      detail = detOf(n, n.position.y);
      for (const r of roots) visit(r, n.position, false);
    }
  }
  pump();
  flushUploads();
  if (tick > swept + .7) {
    swept = tick;
    let over = -MAXTILES;
    for (const r of sats) over += r.w;
    if (over > 0) {
      for (const r of [...sats].filter((r) => r.z > 5 && r.used < tick - 1.5).sort((a, b) => a.used - b.used)) {
        r.drop();
        if ((over -= r.w) <= 0) {
          break;
        }
      }
    }
    if (dems.size > 420) {
      for (const [, r] of dems) {
        if (r.done && r.used < tick - 20) {
          if (r.tex !== NO_DEM) r.tex.dispose();
          r.done = false;
          r.h = null;
        }
      }
    }
  }
}
