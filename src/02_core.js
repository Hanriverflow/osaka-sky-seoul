// ---------------------------------------------------------------------
//  렌더러 · 공용 값 · 전체화면 패스
// ---------------------------------------------------------------------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;
renderer.setClearColor(0, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
const gl = renderer.getContext();
const HQ = !TOUCH; // 휴대폰에서는 가벼운 설정으로 그린다
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  V2 = (x = 0, y = 0) => new THREE.Vector2(x, y),
  C = (h) => new THREE.Color(h);
const scene = new THREE.Scene(), world = new THREE.Group(), camera = new THREE.PerspectiveCamera(45, 1, 0.012, 1600);
scene.add(world); // world: 절대좌표로 놓인 것들. 매 순간 비행기가 원점에 오도록 옮겨서 떨림을 없앤다
const O = V(), camAbs = V(); // 원점의 절대좌표, 카메라의 절대좌표
const RG = EARTH, RTOP = EARTH + 100;
const U = {
  uSun: { value: V(0, .5, -.8) },
  uMoon: { value: V(0, .3, 1) },
  uMoonLit: { value: 0 },
  uMoonOn: { value: 0 },
  uMoonSun: { value: V(1, 0, 0) },
  uE: { value: V(6, 6, 6) },
  uSunG: { value: V() },
  uSunA: { value: V() },
  uSunC: { value: V() },
  uAmbG: { value: V() },
  uAmbC: { value: V() },
  uAmbA: { value: V() },
  uZen: { value: V() },
  uHor: { value: V() },
  uNight: { value: 0 },
  uLamp: { value: 0 },
  uCu: { value: 1 },
  uDeck: { value: 1 },
  uTime: { value: 0 },
  uWT: { value: 0 },
  uOrg: { value: V() },
  uCam: { value: V() },
  uCamR: { value: RG + 1 },
  uPx: { value: 1000 },
  uSnow: { value: 9 },
  uWin: { value: 0 },
  uInv: { value: V2(1, 1) },
  uTr: { value: null },
  uMs: { value: null },
  uSky: { value: null },
  uApL: { value: null },
  uApT: { value: null },
  uShape: { value: null },
  uDetail: { value: null },
  uWx: { value: null },
  uBn: { value: null },
  uCs: { value: null },
  uCsM: { value: new THREE.Vector4(0, 0, 100, 0) },
  uCsOn: { value: 1 },
  uWind: { value: V2() },
};
const quadG = new THREE.BufferGeometry();
quadG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quadS = new THREE.Scene(), quadC = new THREE.Camera(), quadM = new THREE.Mesh(quadG);
quadM.frustumCulled = false;
quadS.add(quadM);
const FS = (uniforms, frag, o = {}) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms,
    vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `in vec2 vUv; ${o.out || 'layout(location=0) out vec4 o0;'}\n${frag}`,
    ...(o.mat || {}),
  });
function pass(mat, target, layer = 0) {
  quadM.material = mat;
  renderer.setRenderTarget(target, layer);
  renderer.render(quadS, quadC);
}
// 32비트 소수 그림판을 못 쓰는 휴대폰에서는 16비트로 바꾼다
const FT = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear')
  ? THREE.FloatType
  : THREE.HalfFloatType;
const HF = THREE.HalfFloatType,
  LIN = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  };
const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { ...LIN, type: HF, ...o });

// ---------------------------------------------------------------------
//  대기: 레일리·미·오존 산란을 실제 계수로 계산한다 (Hillaire 2020)
// ---------------------------------------------------------------------
const ATM = /* glsl */ `
#define RG ${RG.toFixed(1)}
#define RTP ${RTOP.toFixed(1)}
#define PI 3.14159265
const vec3 BR=vec3(5.802e-3,13.558e-3,33.1e-3), BO=vec3(.65e-3,1.881e-3,.085e-3); const float BMS=2.6e-3, BME=2.9e-3;
void medium(float h,out vec3 sR,out float sM,out vec3 ex){ h=max(h,0.); sR=BR*exp(-h/8.); float m=exp(-h/1.25); sM=BMS*m; ex=sR+BME*m+BO*max(0.,1.-abs(h-25.)/15.); }
float topD(float r,float mu){ return max(0.,-r*mu+sqrt(max(r*r*(mu*mu-1.)+RTP*RTP,0.))); }
`;
const TRF = /* glsl */ `
uniform sampler2D uTr;
vec3 trans(float r,float mu){ float H=sqrt(RTP*RTP-RG*RG),rho=sqrt(max(r*r-RG*RG,0.)),d=topD(r,mu),a=RTP-r,b=rho+H; vec2 u=vec2((d-a)/(b-a),rho/H); return texture(uTr,(clamp(u,0.,1.)*vec2(255.,63.)+.5)/vec2(256.,64.)).rgb; }
vec3 sunT(float r,float mu){ float s=RG/r,c=-sqrt(max(1.-s*s,0.)); return trans(r,mu)*smoothstep(-.0068*s,.0068*s,mu-c); }
`;
const SCAT = /* glsl */ `
uniform sampler2D uMs; uniform vec3 uE;
vec3 multi(float r,float mu){ return texture(uMs,(clamp(vec2(mu*.5+.5,(r-RG)/(RTP-RG)),0.,1.)*31.+.5)/32.).rgb; }
float phR(float c){ return .0596831*(1.+c*c); }
float phM(float c){ const float g=.78,k=.1193662*(1.-g*g)/(2.+g*g); return k*(1.+c*c)/pow(max(1.+g*g-2.*g*c,1e-4),1.5); }
// r0: 지구 중심 거리, d: 방향, tmax 까지의 산란광과 투과율
void inscatter(float r0,vec3 d,vec3 sun,float tmax,int n,float bias,out vec3 L,out vec3 T){
  L=vec3(0.); T=vec3(1.); float c=dot(d,sun),pr=phR(c),pm=phM(c),t=0.;
  for(int i=0;i<n;i++){ float a=(float(i)+1.)/float(n); a=pow(a,bias); float t1=tmax*a,dt=t1-t,tm=t+dt*.5; t=t1; float r=sqrt(r0*r0+tm*tm+2.*r0*tm*d.y),mu=(r0*sun.y+tm*c)/r; vec3 sR,ex; float sM; medium(r-RG,sR,sM,ex);
    vec3 st=exp(-ex*dt),S=(sR*pr+sM*pm)*sunT(r,mu)+(sR+sM)*multi(r,mu); L+=T*(S-S*st)/ex; T*=st; }
  L*=uE; }
`;
const trRT = RT(256, 64, { type: FT }),
  msRT = RT(32, 32),
  irRT = RT(64, 5, { type: FT }),
  skyRT = RT(224, 160),
  apRT = new THREE.WebGLRenderTarget(1024, 32, { ...LIN, type: HF, count: 2 });
U.uTr.value = trRT.texture;
U.uMs.value = msRT.texture;
U.uSky.value = skyRT.texture;
U.uApL.value = apRT.textures[0];
U.uApT.value = apRT.textures[1];
pass(
  FS(
    {},
    `${ATM} void main(){ vec2 u=(vUv*vec2(256.,64.)-.5)/vec2(255.,63.); float H=sqrt(RTP*RTP-RG*RG),rho=H*u.y,r=sqrt(rho*rho+RG*RG),a=RTP-r,b=rho+H,d=a+u.x*(b-a),mu=d<1e-4?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.); vec3 od=vec3(0.); float dt=topD(r,mu)/64.;
  for(int i=0;i<64;i++){ float t=(float(i)+.5)*dt,q=sqrt(r*r+t*t+2.*r*t*mu); vec3 sR,ex; float sM; medium(q-RG,sR,sM,ex); od+=ex*dt; } o0=vec4(exp(-od),1.); }`,
  ),
  trRT,
);
pass(
  FS(
    { uTr: U.uTr },
    `${ATM}${TRF} void main(){ vec2 u=(vUv*32.-.5)/31.; float ms=u.x*2.-1.,r0=RG+.02+u.y*(RTP-RG-.04); vec3 L2=vec3(0.),F=vec3(0.),s=vec3(sqrt(1.-ms*ms),ms,0.);
  for(int i=0;i<8;i++)for(int j=0;j<8;j++){ float ct=1.-2.*(float(i)+.5)/8.,st=sqrt(1.-ct*ct),ph=PI*2.*(float(j)+.5)/8.; vec3 d=vec3(st*cos(ph),ct,st*sin(ph)); float b=r0*d.y,q=b*b-r0*r0+RG*RG; bool g=q>0.&&b<0.; float tm=g?-b-sqrt(q):topD(r0,d.y); vec3 T=vec3(1.),l=vec3(0.),f=vec3(0.);
    for(int k=0;k<20;k++){ float dt=tm/20.,t=(float(k)+.5)*dt,r=sqrt(r0*r0+t*t+2.*r0*t*d.y),mu=(r0*ms+t*dot(d,s))/r; vec3 sR,ex; float sM; medium(r-RG,sR,sM,ex); vec3 e=exp(-ex*dt),S=sR+sM; f+=T*(S-S*e)/ex; vec3 I=S*sunT(r,mu)*.0795775; l+=T*(I-I*e)/ex; T*=e; }
    if(g){ float mu=(r0*ms+tm*dot(d,s))/RG; l+=T*sunT(RG,mu)*max(mu,0.)*.25/PI; } L2+=l/64.; F+=f/64.; } o0=vec4(L2/(1.-F),1.); }`,
  ),
  msRT,
);
// 하늘이 땅에 주는 빛(복사조도): 가로 = 해 높이, 세로 = 고도 0~12km
pass(
  FS(
    { uTr: U.uTr, uMs: U.uMs, uE: { value: V(1, 1, 1) } },
    `${ATM}${TRF}${SCAT} void main(){ float ms=(vUv.x*64.-.5)/63.*1.3-.3,r0=RG+.01+(vUv.y*5.-.5)*3.; vec3 s=vec3(sqrt(max(1.-ms*ms,0.)),ms,0.),E=vec3(0.);
  for(int i=0;i<8;i++)for(int j=0;j<16;j++){ float ct=sqrt((float(i)+.5)/8.),st=sqrt(1.-ct*ct),ph=PI*2.*(float(j)+.5)/16.; vec3 d=vec3(st*cos(ph),ct,st*sin(ph)),L,T; inscatter(r0,d,s,topD(r0,ct),16,1.6,L,T); E+=L*PI/128.; } o0=vec4(E,1.); }`,
  ),
  irRT,
);
const trCPU = new Float32Array(256 * 64 * 4), irCPU = new Float32Array(64 * 5 * 4);
for (const [t, a] of [[trRT, trCPU], [irRT, irCPU]]) {
  renderer.setRenderTarget(t);
  gl.readPixels(0, 0, t.width, t.height, gl.RGBA, gl.FLOAT, a);
}
const bilin = (a, W, H, u, v, out) => {
  const x = clamp(u) * (W - 1),
    y = clamp(v) * (H - 1),
    i = Math.min(W - 2, x | 0),
    j = Math.min(H - 2, y | 0),
    f = x - i,
    g = y - j,
    q = (j * W + i) * 4;
  const k = (c) => lerp(lerp(a[q + c], a[q + 4 + c], f), lerp(a[q + W * 4 + c], a[q + W * 4 + 4 + c], f), g);
  return out.set(k(0), k(1), k(2));
};
function sunTrans(h, mu, out) { // 고도 h(km)에서 본 햇빛의 투과율
  const r = RG + Math.max(h, .001),
    H = Math.sqrt(RTOP ** 2 - RG ** 2),
    rho = Math.sqrt(r * r - RG * RG),
    d = Math.max(0, -r * mu + Math.sqrt(Math.max(r * r * (mu * mu - 1) + RTOP ** 2, 0))),
    a = RTOP - r,
    b = rho + H,
    s = RG / r,
    c = -Math.sqrt(Math.max(1 - s * s, 0));
  return bilin(trCPU, 256, 64, (d - a) / (b - a), rho / H, out).multiplyScalar(smooth(-.0068 * s, .0068 * s, mu - c));
}
const skyIrr = (h, mu, out) => bilin(irCPU, 64, 5, (mu + .3) / 1.3, h / 12, out);

// 하늘색 표(매 순간 갱신)와 화면 공간 공기 원근 표
const skyLut = FS(
  { uTr: U.uTr, uMs: U.uMs, uE: U.uE, uSun: U.uSun, uCamR: U.uCamR },
  `${ATM}${TRF}${SCAT} uniform vec3 uSun; uniform float uCamR;
void main(){ vec2 u=(vUv*vec2(224.,160.)-.5)/vec2(223.,159.); float r=uCamR,Vh=sqrt(r*r-RG*RG),be=acos(Vh/r),za=PI-be,a; if(vUv.y<.5){ float c=1.-min(vUv.y*160.-.5,79.)/79.; a=za*(1.-c*c); } else { float c=max(vUv.y*160.-80.5,0.)/79.; a=za+be*c*c; }
  float ca=1.-2.*u.x*u.x,sa=sqrt(max(1.-ca*ca,0.)); vec3 s=vec3(sqrt(max(1.-uSun.y*uSun.y,0.)),uSun.y,0.),d=vec3(sin(a)*ca,cos(a),sin(a)*sa); float b=r*d.y,q=b*b-r*r+RG*RG,tm=(q>0.&&b<0.)?-b-sqrt(q):topD(r,d.y); vec3 L,T; inscatter(r,d,s,tm,34,1.7,L,T); o0=vec4(L,1.); }`,
);
const AP_D = 420,
  apLut = FS(
    {
      uTr: U.uTr,
      uMs: U.uMs,
      uE: U.uE,
      uSun: U.uSun,
      uCamR: U.uCamR,
      uHor: U.uHor,
      uIP: { value: new THREE.Matrix4() },
    },
    `${ATM}${TRF}${SCAT} uniform vec3 uSun,uHor; uniform float uCamR; uniform mat4 uIP;
void main(){ float k=floor(vUv.x*32.); vec2 q=(vec2(fract(vUv.x*32.),vUv.y)*32.-.5)/31.; vec4 v=uIP*vec4(q*2.-1.,1.,1.); vec3 d=normalize(v.xyz/v.w); float w=(k+1.)/32.,tm=w*w*${AP_D}.; float r=uCamR,b=r*d.y,g=b*b-r*r+RG*RG; if(g>0.&&b<0.) tm=min(tm,-b-sqrt(g)); vec3 L,T; inscatter(r,d,uSun,tm,int(6.+k*.4),1.4,L,T); o0=vec4(L+uHor*(1.-T),1.); o1=vec4(T,1.); }`,
    { out: 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;' },
  );
const NOISE = /* glsl */ `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
`;
const SKYF = /* glsl */ `
#ifndef PI
#define PI 3.14159265
#endif
uniform sampler2D uSky; uniform float uCamR,uNight; uniform vec3 uSun,uZen,uHor;
vec3 skyL(vec3 d){ float r=uCamR,Vh=sqrt(r*r-${
  (RG * RG).toFixed(1)
}),be=acos(Vh/r),za=PI-be,a=acos(clamp(d.y,-1.,1.)),v; if(a<za){ v=1.-sqrt(max(1.-a/za,0.)); v=(v*79.+.5)/160.; } else { v=sqrt(clamp((a-za)/be,0.,1.)); v=(v*79.+80.5)/160.; }
  vec2 q=normalize(d.xz+vec2(1e-6)),s=normalize(uSun.xz+vec2(1e-6)); float u=sqrt(clamp(.5-.5*dot(q,s),0.,1.)); vec3 c=texture(uSky,vec2((u*223.+.5)/224.,v)).rgb;
  float y=max(d.y+Vh/r*.6,0.); return c+mix(uZen,uHor,exp(-y*4.4)); }
`;
const APF = /* glsl */ `
uniform sampler2D uApL,uApT; uniform vec2 uInv;
void apAt(vec2 s,float D,out vec3 L,out vec3 T){ float w=sqrt(clamp(D/${AP_D}.,0.,1.))*32.,k=w-1.,a=floor(max(k,0.)),f=clamp(k-a,0.,1.),b=min(a+1.,31.); a=min(a,31.); s=(clamp(s,0.,1.)*31.+.5)/32.; vec2 A=vec2((a+s.x)/32.,s.y),B=vec2((b+s.x)/32.,s.y);
  L=mix(texture(uApL,A).rgb,texture(uApL,B).rgb,f); T=mix(texture(uApT,A).rgb,texture(uApT,B).rgb,f); if(k<0.){ L*=w*w; T=mix(vec3(1.),T,w*w); } }
vec3 aerial(vec3 c,float D){ vec3 L,T; apAt(gl_FragCoord.xy*uInv,D,L,T); return c*T+L; }
`;

// ---------------------------------------------------------------------
//  구름 재료: 3D 노이즈(펄린-월리), 푸른 노이즈, 구름 배치도
// ---------------------------------------------------------------------
const N3 = /* glsl */ `
vec3 h33(vec3 p){ uvec3 q=uvec3(ivec3(p))*uvec3(1597334673U,3812015801U,2798796415U); uint n=q.x^q.y^q.z; q=n*uvec3(1597334673U,3812015801U,2798796415U); return -1.+2.*vec3(q)*(1./4294967295.); }
float gn(vec3 x,float f){ vec3 p=floor(x),w=fract(x),u=w*w*w*(w*(w*6.-15.)+10.); float r[8]; for(int i=0;i<8;i++){ vec3 o=vec3(i&1,(i>>1)&1,(i>>2)&1); r[i]=dot(h33(mod(p+o,f)),w-o); } vec4 a=mix(vec4(r[0],r[1],r[2],r[3]),vec4(r[4],r[5],r[6],r[7]),u.z); vec2 b=mix(a.xy,a.zw,u.y); return mix(b.x,b.y,u.x); }
float wo(vec3 x,float f){ x*=f; vec3 i=floor(x),p=fract(x); float m=1e4; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 o=vec3(a,b,c),h=h33(mod(i+o,vec3(f)))*.5+.5; h+=o; vec3 d=p-h; m=min(m,dot(d,d)); } return 1.-m; }
float wf(vec3 p,float f){ return wo(p,f)*.625+wo(p,f*2.)*.25+wo(p,f*4.)*.125; }
float pf(vec3 p,float f){ float a=1.,s=0.; for(int i=0;i<6;i++){ s+=a*gn(p*f,f); f*=2.; a*=.56; } return s; }
float rm(float x,float a,float b,float c,float d){ return (x-a)/(b-a)*(d-c)+c; }
`;
function noise3D(n, body) {
  const rt = new THREE.WebGL3DRenderTarget(n, n, n, {
    type: THREE.UnsignedByteType,
    format: THREE.RedFormat,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });
  rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping;
  const m = FS({ uZ: { value: 0 } }, `uniform float uZ; ${N3} void main(){ vec3 p=vec3(vUv,uZ); ${body} }`);
  for (let i = 0; i < n; i++) {
    m.uniforms.uZ.value = (i + .5) / n;
    if (i === n - 1) rt.texture.generateMipmaps = true;
    pass(m, rt, i);
  }
  renderer.setRenderTarget(null);
  m.dispose();
  return rt.texture;
}
U.uShape.value = noise3D(
  HQ ? 128 : 64,
  `float a=mix(1.,pf(p,4.),.5); a=abs(a*2.-1.); float w=wf(p,4.),s=rm(a,0.,1.,w,1.); float l=wf(p,8.)*.625+wf(p,16.)*.25+wf(p,24.)*.125; o0=vec4(clamp(rm(s,l-1.,1.,0.,1.),0.,1.));`,
);
U.uDetail.value = noise3D(HQ ? 64 : 32, `o0=vec4(clamp(wf(p,4.)*.6+wf(p,8.)*.3+wf(p,14.)*.1,0.,1.));`);
{
  const b = atob('/*BLUENOISE*/'), d = new Uint8Array(4096);
  for (let i = 0; i < 4096; i++) d[i] = b.charCodeAt(i);
  const t = new THREE.DataTexture(d, 64, 64, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  U.uBn.value = t;
}
// 배치도: 항로를 따라 어디에 어떤 구름을 둘지 (R 뭉게구름 양, G 구름바다 양, B 구름바다 높이)
const WX = { x0: -510, z0: -300, w: 1020, h: 600 };
const wxCtl = (() => {
  const W = 340, H = 200, d = new Uint8Array(W * H * 4), pts = [];
  for (let s = 0; s <= F.path.total; s += 4) {
    const p = F.posAt(s);
    pts.push([toX(p.lon), toZ(p.lat), s]);
  }
  const bump = (s, a, b, e) => smooth(a - e, a + e, s) * (1 - smooth(b - e, b + e, s));
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = WX.x0 + (i + .5) / W * WX.w, z = WX.z0 + (j + .5) / H * WX.h;
      let b = 1e9, s = 0, k = 0;
      pts.forEach((p, n) => {
        const q = (p[0] - x) ** 2 + (p[1] - z) ** 2;
        if (q < b) {
          b = q;
          s = p[2];
          k = n;
        }
      });
      const p = pts[Math.max(0, k - 1)],
        q = pts[Math.min(pts.length - 1, k + 1)],
        side = Math.sign((q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0])) || 1,
        L = Math.sqrt(b) * side; // L > 0 : 항로 오른쪽
      let cu = .5 * bump(s, 36, 128, 12) + .42 * bump(s, 300, 420, 14) + .12;
      cu *= 1 - .8 * bump(s, 92, 116, 5) * smooth(34, 14, Math.abs(L - 6));
      cu *= smooth(9, 26, Math.abs(L) + (s > 34 && s < 440 ? 12 : 0));
      cu *= 1 - .92 * smooth(38, 14, Math.hypot(x - APS[1].x, z - APS[1].z));
      cu *= 1 - .9 * smooth(52, 26, Math.hypot(x - toX(135.4), z - toZ(34.6)));
      let st = bump(s, 146, 292, 14) * (.72 + .28 * Math.sin(s * .045)), top = .46;
      const f = bump(s, 441, 466.6, 2.2) * smooth(60, 24, Math.abs(L));
      if (f > .01) {
        st = Math.max(st, f * .96);
        top = lerp(top, .68, smooth(0, .3, f));
      }
      const o = (j * W + i) * 4;
      d[o] = 255 * clamp(cu);
      d[o + 1] = 255 * clamp(st);
      d[o + 2] = 255 * top;
      d[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, W, H);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const wxRT = new THREE.WebGLRenderTarget(HQ ? 2040 : 1020, HQ ? 1200 : 600, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: false,
});
wxRT.texture.wrapS = wxRT.texture.wrapT = THREE.MirroredRepeatWrapping;
// R 덮임, G 꼭대기 높이(/5km), B 밑면 높이(/5km), A 부드러움(1 = 구름바다)
pass(
  FS(
    { uC: { value: wxCtl } },
    `${NOISE} uniform sampler2D uC;
float cell(vec2 p,float r0,float r1,float am,out float hh){ vec2 i=floor(p),f=fract(p); float m=0.; hh=0.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ vec2 o=vec2(a,b),h=h22(i+o),c=o+.15+.7*h-f; float k=h12(i+o+7.3),on=step(1.-am,h12(i+o+31.7)),R=mix(r0,r1,k*k); float v=on*(1.-smoothstep(0.,1.,length(c)/R)); if(v>m){ m=v; hh=mix(.35,1.,k); } } return m; }
void main(){ vec3 c=texture(uC,vUv).rgb; vec2 q=vUv*vec2(${WX.w}.,${WX.h}.); vec2 w=q+3.*(vec2(fbm(q*.11),fbm(q*.11+40.))-.5); float a,b,h1,h2; a=cell(w*.16,.32,.62,c.r*.85*smoothstep(.25,.62,fbm(q*.028+9.)+.12),h1); b=cell(w*.37+19.,.3,.6,c.r*.75*smoothstep(.2,.6,fbm(q*.05)+.1),h2);
  float cu=max(a,b*.86),hh=a>b*.86?h1:h2*.62; vec2 s=mat2(.82,.57,-.57,.82)*q; float st=fbm(vec2(s.x*.035,s.y*.09))*.6+fbm(q*.21)*.4; float sc=smoothstep(.0,.30,st-.70+c.g*.62)*step(.02,c.g);
  float top=c.b; vec4 A=vec4(cu,mix(.40,.80,hh),.255+.03*vn(q*.08),0.),B=vec4(sc*.98,top+.05*(fbm(q*.13)-.5),top>.6?top-.19:.25,1.); float k=smoothstep(0.,.12,sc-cu*.5); o0=mix(A,B,k); o0.r=max(A.r,B.r); }`,
  ),
  wxRT,
);
U.uWx.value = wxRT.texture;
const wxCPU = new Uint8Array(wxRT.width * wxRT.height * 4);
renderer.readRenderTargetPixels(wxRT, 0, 0, wxRT.width, wxRT.height, wxCPU);
renderer.setRenderTarget(null);
const wxAt = (x, z) => {
  const i = clamp(Math.round((x - WX.x0) / WX.w * wxRT.width), 0, wxRT.width - 1),
    j = clamp(Math.round((z - WX.z0) / WX.h * wxRT.height), 0, wxRT.height - 1),
    o = (j * wxRT.width + i) * 4;
  return [wxCPU[o] / 255, wxCPU[o + 1] / 51, wxCPU[o + 2] / 51, wxCPU[o + 3] / 255];
};
