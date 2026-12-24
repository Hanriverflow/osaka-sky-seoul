// ---------------------------------------------------------------------
//  입체 구름: 3D 노이즈로 된 구름 속을 광선이 지나가며 빛을 모은다
// ---------------------------------------------------------------------
const CLD = /* glsl */ `
#define RG ${RG.toFixed(1)}
precision highp sampler3D;
uniform sampler3D uShape,uDetail; uniform sampler2D uWx; uniform vec2 uWind; uniform float uCu,uDeck;   // uCu: 뭉게구름은 해가 지면 스러진다, uDeck: 구름바다는 뚫고 내려온 뒤 걷힌다
const float C0=.95,C1=4.3;
float rmp(float x,float a,float b){ return clamp((x-a)/(b-a),0.,1.); }
// ab: 절대 위치(km), alt: 해발 고도(km). 0~1 밀도
float dens(vec2 ab,float alt,float lod,float det,out float hn){
  vec4 w=textureLod(uWx,(ab-vec2(${WX.x0}.,${WX.z0}.))/vec2(${WX.w}.,${WX.h}.),0.); w.r*=mix(uCu,uDeck,w.a); float b=w.b*5.,t=w.g*5.; hn=(alt-b)/max(t-b,.08); if(hn<=0.||hn>=1.||w.r<.012) return 0.;
  vec3 q=vec3(ab.x+uWind.x,alt*1.12,ab.y+uWind.y); float s=textureLod(uShape,q*mix(.30,.21,w.a),lod).r;
  if(w.a>.5){ s=mix(s,textureLod(uShape,vec3(q.z*.088,q.y*.03,q.x*.088)+.37,lod).r,.52); hn=(alt-b)/max(t-(1.-s)*(1.02-s*.3)*(t-b)*1.15*w.a-b,.08); if(hn>=1.) return 0.; if(det>0.&&hn>.35){ float e1=textureLod(uDetail,q*.86+.21,lod).r*.17+(det>1.?textureLod(uDetail,q*3.1,lod).r*.05*(det-1.):0.); hn=hn/max(1.-e1*w.a/max((alt-b)/hn,.1),.05); if(hn>=1.) return 0.; } }   // 구름바다의 꼭대기를 몽글몽글하게
  float pr=mix(smoothstep(0.,.07,hn)*(1.-pow(hn,2.2)),smoothstep(0.,.25,hn)*smoothstep(1.,.86,hn),w.a);
  float d=rmp(s*pr,1.-w.r*.93,1.)*mix(w.r,1.,.35); if(d<=0.||det<=0.) return d;
  float e=textureLod(uDetail,q*1.5+vec3(0.,s*.3,0.),lod).r; if(det>1.) e=mix(e,textureLod(uDetail,q*5.3,max(lod-.6,0.)).r,.42*(det-1.)); e=mix(e,1.-e,clamp(hn*5.,0.,1.)); return rmp(d,e*.42*min(det,1.)*(1.-.3*w.a),1.); }
`;
const cW = { value: 4 };
const cloudU = {
  ...U,
  uDepth: { value: null },
  uIP: apLut.uniforms.uIP,
  uFwd: { value: V() },
  uNF: { value: V2() },
  uH: { value: 1 },
  uPl: { value: V2(1, 1) },
  uFr: { value: 0 },
  uLd: { value: V(0, 1, 0) },
  uLc: { value: V() },
  uJit: { value: V2() },
  uPs,
  uPsM,
  uPsC,
  uGl: { value: 0 },
  uZm: { value: 1 },
  uSt: { value: 116 },
  uSk: { value: .0165 },
  uLt: { value: 6 },
  uLg: { value: 1.85 },
};
const cloudMat = FS(
  cloudU,
  /* glsl */ `${CLD}${APF}
uniform sampler2D uDepth,uBn,uPs; uniform mat4 uIP,uPsM; uniform vec3 uFwd,uCam,uOrg,uLd,uLc,uAmbC,uAmbG,uSun; uniform vec4 uPsC; uniform vec2 uNF,uPl,uJit; uniform float uH,uFr,uNight,uGl,uZm,uSk,uLg; uniform int uSt,uLt;
float hg(float c,float g){ return (1.-g*g)/pow(max(1.+g*g-2.*g*c,1e-4),1.5); }
bool rts(float dy,float qa,float c,out float a,out float b){ float q=dy*dy-4.*qa*c; if(q<0.) return false; q=sqrt(q); float s=dy>=0.?-.5*(dy+q):-.5*(dy-q),r1=s/qa,r2=c/s; a=min(r1,r2); b=max(r1,r2); return true; }
void main(){
  o0=vec4(0.,0.,0.,1.); o1=vec4(0.,0.,0.,1.); o2=vec4(120.,0.,0.,1.);
  vec2 uv=vUv+uJit; vec4 v=uIP*vec4(uv*2.-1.,1.,1.); vec3 d=normalize(v.xyz/v.w); float z=texture(uDepth,uv).r, D=z>=1.?1e5:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x))/max(dot(d,uFwd),.05); if(D<uPl.y) D=1e5;
  float qa=max((1.-d.y*d.y)/(2.*RG),1e-8),a,b,e,f,t0=0.,t1=0.; bool A=rts(d.y,qa,uH-C1,a,b),B=rts(d.y,qa,uH-C0,e,f),G; float g1,g2;
  if(uH>C1){ if(!A||a<0.) return; t0=a; t1=B&&e>0.?e:b; } else if(uH<C0){ if(d.y<-.02&&!B) return; if(!A||!B) return; t0=max(f,0.); t1=b; } else { t0=0.; t1=B&&e>0.?e:b; }
  G=rts(d.y,qa,uH,g1,g2); if(G&&g1>0.) D=min(D,g1); t1=min(min(t1,D),t0+150.); t1=min(t1,215.); if(t0>=t1) return;
  float j=fract(texture(uBn,gl_FragCoord.xy/64.).r+uFr*.61803399),mu=dot(d,uLd),T=1.,dm=0.,wm=0.; vec3 L=vec3(0.); bool fine=false,nd=false; int em=0;
  // 여러 번 튕긴 빛을 세 겹의 위상함수로 흉내 낸다
  vec3 ph=vec3(mix(hg(mu,.82),hg(mu,-.28),.34),mix(hg(mu,.46),hg(mu,-.14),.4),1.);
  float an=acos(clamp(-dot(d,uSun),-1.,1.))*57.2958; vec3 gl=vec3(0.); if(uGl>.01&&an<13.){ vec3 k=vec3(1.,.83,.68)*3.6; vec3 x=(vec3(an)-k)/.72,y=(vec3(an)-k*1.95)/1.05; gl=uGl*(1.5*exp(-an*an*.5)+1.15*exp(-x*x)+.42*exp(-y*y))*smoothstep(13.,8.,an); }
  vec3 u1=normalize(cross(uLd,vec3(.13,.98,.17))),u2=cross(u1,uLd);   // 해를 향해 원뿔 모양으로 흩어 재면 그림자가 부드럽다
  float ck=2.4/sqrt(uZm),sk=uSk*uZm,dt0=max(.042,t0*sk),t=t0+j*dt0*ck;
  for(int i=0;i<uSt;i++){
    if(!nd&&t>uPl.x){ o1=vec4(L,T); nd=true; }
    if(t>=t1||T<.012) break; float dt=max(.042,t*sk); if(!fine) dt*=ck;
    vec3 p=uCam+d*t; float al=uH+t*d.y+t*t*qa,hn,lod=max(0.,log2(dt*9.))*.55,det=smoothstep(80.,24.,t)+smoothstep(9.,2.,t); vec2 ab=p.xz+uOrg.xz;
    if(t<9.){ vec3 y=vec3(ab.x,al,ab.y)*1.3; ab+=(vec2(textureLod(uDetail,y,0.).r,textureLod(uDetail,y.zyx+.4,0.).r)-.5)*.22*smoothstep(9.,3.,t); }   // 가까운 구름은 읽는 자리를 조금씩 흔들어, 노이즈의 격자선이 곧은 줄로 보이지 않게 한다
    float r=dens(ab,al,lod,det,hn);
    if(r<=0.){ if(fine&&++em>5) fine=false; t+=dt; continue; }
    if(!fine){ fine=true; em=0; t=max(t-dt*.6,t0); r=0.; if(i>0) { t+=.001; continue; } } em=0;
    r*=smoothstep(208.,120.,t); float sg=r*46.,od=0.,sl=.05,s0=0.; vec3 q; float h2;
    for(int k=0;k<uLt;k++){ float r1=fract(j*5.37+float(k)*.6180+float(i)*.3819),r2=fract(j*11.93+float(k)*.7549+float(i)*.5698)*6.2832,m=s0+sl*r1; vec3 o=(u1*cos(r2)+u2*sin(r2))*m*.34*sqrt(r1)+uLd*m; od+=dens(ab+o.xz,al+o.y,lod+float(k)*.7,k<2?min(det,1.):0.,h2)*sl; s0+=sl; sl*=uLg; }
    od*=46.; float lit=dot(ph*vec3(1.,.62,.56),exp(-od*vec3(1.,.32,.095)));
    vec3 E=uLc*lit; if(uPsC.w>.5){ vec3 w=uPsC.xyz-p; float q1=dot(w,uSun); if(q1>0.&&q1<1.6){ vec4 s=uPsM*vec4(p,1.); vec2 u=s.xy/s.w+(vec2(j,fract(j*7.13+.3))-.5)*.0093*q1/.054; if(all(lessThan(abs(u-.5),vec2(.5)))&&texture(uPs,u).r<.9999) E*=.25; } }
    E*=1.+gl*1.4; vec3 S=E*.150+uAmbC*.180*(.34+.66*hn)+uAmbG*.03*(1.-hn); S*=mix(1.,1.-exp(-sg*.16-.35),.45*(1.-smoothstep(.2,.9,mu)));
    float e1=exp(-sg*dt); vec3 I=S*(1.-e1); L+=T*I; float w=T*(1.-e1); dm+=w*t; wm+=w; T*=e1; t+=dt;
  }
  if(!nd) o1=vec4(L,T); if(wm>0.) dm/=wm; else dm=min(t1,120.);
  vec3 La,Ta; apAt(uv,dm,La,Ta); T=smoothstep(.012,1.,T); o0=vec4(L*Ta+La*(1.-T),T); o2=vec4(dm,0.,0.,1.);
}`,
  { out: 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;' },
);
const CQ = HQ ? { n: 116, k: .0165, l: 6, g: 1.85 } : { n: 56, k: .034, l: 4, g: 2.3 }; // 구름 품질: 걸음 수, 걸음 폭, 빛 쪽으로 재는 횟수
const cRes = FS(
  {
    uC: { value: null },
    uN: { value: null },
    uD: { value: null },
    uH0: { value: null },
    uH1: { value: null },
    uIP: apLut.uniforms.uIP,
    uPVP: { value: new THREE.Matrix4() },
    uCam: U.uCam,
    uMv: { value: V() },
    uPx1: { value: V2() },
    uK: { value: 1 },
  },
  /* glsl */ `
uniform sampler2D uC,uN,uD,uH0,uH1; uniform mat4 uIP,uPVP; uniform vec3 uCam,uMv; uniform vec2 uPx1; uniform float uK;
void main(){ vec4 c=texture(uC,vUv),n=texture(uN,vUv); if(uK>.99){ o0=c; o1=n; return; }
  vec4 v=uIP*vec4(vUv*2.-1.,1.,1.); vec3 p=uCam+normalize(v.xyz/v.w)*texture(uD,vUv).r+uMv; vec4 q=uPVP*vec4(p,1.); vec2 u=q.xy/q.w*.5+.5; vec4 a=c,b=c,m=c,m2=c*c; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ if(i==0&&j==0) continue; vec4 s=texture(uC,vUv+vec2(i,j)*uPx1); m+=s; m2+=s*s; } m/=9.; m2=sqrt(max(m2/9.-m*m,0.)); a=m-m2*1.35; b=m+m2*1.35;
  bool ok=q.w>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.))); float k=ok?uK:.7; o0=mix(clamp(texture(uH0,ok?u:vUv),a,b),c,k); if(!ok) o0=mix(m,c,.4); o1=mix(texture(uH1,vUv),n,max(uK,.22)); }`,
  { out: 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;' },
);
// 구름이 땅과 바다에 드리우는 그림자
const csRT = new THREE.WebGLRenderTarget(HQ ? 1024 : 512, HQ ? 512 : 256, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: false,
});
const csMat = FS(
  {
    uShape: U.uShape,
    uDetail: U.uDetail,
    uWx: U.uWx,
    uWind: U.uWind,
    uCu: U.uCu,
    uDeck: U.uDeck,
    uCsM: U.uCsM,
    uLd: cloudU.uLd,
  },
  /* glsl */ `${CLD} uniform vec4 uCsM; uniform vec3 uLd;
void main(){ bool n=vUv.x<.5; vec2 u=vec2(n?vUv.x*2.:vUv.x*2.-1.,vUv.y)-.5; vec2 q=uCsM.xy+u*(n?uCsM.z:uCsM.w); float y=max(uLd.y,.07),od=0.,h; for(int i=0;i<18;i++){ float al=C0+(float(i)+.5)/18.*(C1-C0); od+=dens(q+uLd.xz/y*(al-2.4),al,n?1.:2.5,0.,h); } od*=46.*(C1-C0)/18./y; o0=vec4(mix(.16,1.,exp(-od*.32))); }`,
);
U.uCs.value = csRT.texture;
let cRT = null, hRT = [null, null], cFlip = 0, cReset = 3, cAcc = 0;
const pVP = new THREE.Matrix4(), pO = V();
const MRT = (w, h, n) => new THREE.WebGLRenderTarget(w, h, { ...LIN, type: HF, count: n });
function sizeClouds(w, h) {
  const k = HQ ? 2 : 3, a = Math.max(8, Math.round(w / k)), b = Math.max(8, Math.round(h / k));
  cRT?.dispose();
  hRT.forEach((r) => r?.dispose());
  cRT = MRT(a, b, 3);
  hRT = [MRT(a, b, 2), MRT(a, b, 2)];
  cReset = 3;
}
const HAL = [[.5, .333], [.25, .667], [.75, .111], [.125, .444], [.625, .778], [.375, .222], [.875, .556], [
    .0625,
    .889,
  ]],
  mT = new THREE.Matrix4(),
  mR = new THREE.Matrix4();
function lightForClouds() {
  const s = U.uSunC.value, m = Math.max(s.x, s.y, s.z), n = U.uNight.value;
  const gw = smooth(.9, -1.2, skyNow.sunAlt) * smooth(-8, -3, skyNow.sunAlt);
  if (m > .1 || gw > .02) {
    cloudU.uLd.value.copy(U.uSun.value);
    if (gw > 0) {
      cloudU.uLd.value.y = lerp(cloudU.uLd.value.y, .07, gw);
      cloudU.uLd.value.normalize();
    }
    cloudU.uLc.value.copy(s);
    const x = U.uE.value.x * gw;
    cloudU.uLc.value.x += .085 * x;
    cloudU.uLc.value.y += .030 * x;
    cloudU.uLc.value.z += .014 * x;
  } else {
    const k = 2.6 * n * U.uMoonLit.value * smooth(-1, 12, skyNow.moonAlt);
    cloudU.uLd.value.copy(U.uMoon.value);
    if (cloudU.uLd.value.y < .05) cloudU.uLd.value.set(0, 1, 0);
    cloudU.uLc.value.set(.62 * k, .72 * k, 1. * k);
  }
  if (cloudU.uLd.value.y < -.03) cloudU.uLd.value.y = -.03;
}
function renderClouds(depthTex) {
  const cu = cloudU, H = camAbs.y;
  mR.extractRotation(camera.matrixWorldInverse);
  mT.multiplyMatrices(camera.projectionMatrix, mR);
  cu.uDepth.value = depthTex;
  camera.getWorldDirection(cu.uFwd.value);
  cu.uNF.value.set(camera.near, camera.far);
  cu.uH.value = H;
  const zm = cu.uZm.value = clamp(camera.fov / 38, .36, 1);
  cu.uSt.value = Math.round(CQ.n / zm);
  cu.uSk.value = CQ.k;
  cu.uLt.value = CQ.l;
  cu.uLg.value = CQ.g;
  const dp = camera.position.distanceTo(plane.position);
  // 이보다 가까운 것은 구름을 가로막지 않고 따로 겹친다. 멀리 나는 종이학까지 넣어야 학이 지나간 자리에 구멍이 남지 않는다
  cu.uPl.value.set(Math.max(dp, .004), dp + (cranes.visible ? .6 : .032));
  const mvp = pm2.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    it = cReset ? (holdT > 0 ? 2 : HQ ? 9 : 5) : 1,
    rr = cRes.uniforms;
  rr.uMv.value.copy(O).sub(pO);
  rr.uPx1.value.set(1 / cRT.width, 1 / cRT.height);
  for (let i = 0; i < it; i++) {
    const f = (frame * 3 + i) % 8;
    cu.uFr.value = (frame + i * 5) % 64;
    cu.uJit.value.set((HAL[f][0] - .5) / cRT.width, (HAL[f][1] - .5) / cRT.height);
    pass(cloudMat, cRT);
    rr.uC.value = cRT.textures[0];
    rr.uN.value = cRT.textures[1];
    rr.uD.value = cRT.textures[2];
    rr.uH0.value = hRT[cFlip].textures[0];
    rr.uH1.value = hRT[cFlip].textures[1];
    if (cReset && !i) cAcc = 0;
    rr.uK.value = Math.max(.085, 1 / ++cAcc);
    if (cReset) {
      rr.uPVP.value.copy(mvp);
      rr.uMv.value.set(0, 0, 0);
    } else rr.uPVP.value.copy(pVP);
    cFlip ^= 1;
    pass(cRes, hRT[cFlip]);
  }
  cReset = 0;
  pVP.copy(mvp);
  pO.copy(O);
  return hRT[cFlip].textures;
}
const pm2 = new THREE.Matrix4();
function renderCloudShadow() {
  const s0 = 34, s1 = 260, q = s0 / 512, g = (v) => Math.round(v / q) * q;
  U.uCsM.value.set(g(camAbs.x + cloudU.uFwd.value.x * 7), g(camAbs.z + cloudU.uFwd.value.z * 7), s0, s1);
  pass(csMat, csRT);
}
