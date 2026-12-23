// ---------------------------------------------------------------------
//  화면 합성: 구름 → 움직임 번짐 → 빛 번짐 → 색 보정 → 장면 겹치기
// ---------------------------------------------------------------------
let hdr = null,
  comp = null,
  blooms = [],
  ldr = [null, null],
  lf = 0,
  ratio = Math.min(devicePixelRatio || 1, TOUCH ? 1.5 : 2),
  hold = 0,
  holdT = 0;
const compMat = FS(
  {
    uS: { value: null },
    uZ: { value: null },
    uC: { value: null },
    uN: { value: null },
    uIP: apLut.uniforms.uIP,
    uCam: U.uCam,
    uFwd: cloudU.uFwd,
    uNF: cloudU.uNF,
    uPVP: { value: new THREE.Matrix4() },
    uMv: { value: V() },
    uBl: { value: 0 },
    uC1: { value: V2() },
    uBn: U.uBn,
    uFr: cloudU.uFr,
  },
  /* glsl */ `
uniform sampler2D uS,uZ,uC,uN,uBn; uniform mat4 uIP,uPVP; uniform vec3 uCam,uFwd,uMv; uniform vec2 uNF,uC1; uniform float uBl,uFr;
vec4 bic(sampler2D t,vec2 uv,vec2 px){ vec2 p=uv/px-.5,f=fract(p); p-=f; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w; vec2 a=(p-.5)*px,b=(p+.5+o)*px,c=(p+2.5)*px; return max(texture(t,vec2(b.x,a.y))*w.x*w0.y+texture(t,vec2(a.x,b.y))*w0.x*w.y+texture(t,b)*w.x*w.y+texture(t,vec2(c.x,b.y))*w3.x*w.y+texture(t,vec2(b.x,c.y))*w.x*w3.y,0.)/max(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y,1e-4); }
vec3 one(vec2 u){ vec4 s=texture(uS,u),c=bic(uC,u,uC1),n=texture(uN,u); c.a=min(c.a,1.); float a=clamp(s.a,0.,1.); return s.rgb*mix(c.a,n.a,a)+mix(c.rgb,n.rgb,a); }
void main(){ vec4 s=texture(uS,vUv); vec3 c=one(vUv); float A=clamp(s.a,0.,1.);
  if(uBl>0.&&A<.5){ float z=texture(uZ,vUv).r; vec4 v=uIP*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(v.xyz/v.w); float D=z>=1.?400.:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x))/max(dot(d,uFwd),.05); vec4 q=uPVP*vec4(uCam+d*D+uMv,1.);
    if(q.w>0.){ vec2 m=(q.xy/q.w*.5+.5-vUv)*uBl; float l=length(m); if(l>.0009){ m*=min(1.,.045/l); float j=texture(uBn,gl_FragCoord.xy/64.+uFr*.37).r-.5,w=1.; for(int i=0;i<7;i++){ vec2 u=vUv+m*((float(i)+.5+j)/7.-.5); vec4 k=texture(uS,u); if(k.a<.5){ c+=one(u); w+=1.; } } c/=w; } } }
  o0=vec4(min(c,vec3(60.)),A); }`,
);
const dnMat = FS(
  { uT: { value: null }, uP: { value: V2() }, uF: { value: 0 } },
  `uniform sampler2D uT; uniform vec2 uP; uniform float uF; vec3 s(vec2 o){ return texture(uT,vUv+o*uP).rgb; } vec3 k(vec3 c){ return uF>.5?c/(1.+max(c.r,max(c.g,c.b))*.35):c; }
void main(){ vec3 a=k(s(vec2(-1,-1))),b=k(s(vec2(1,-1))),c=k(s(vec2(-1,1))),d=k(s(vec2(1,1))),e=k(s(vec2(0.))); vec3 r=e*.125+(a+b+c+d)*.125+(k(s(vec2(-2,-2)))+k(s(vec2(2,-2)))+k(s(vec2(-2,2)))+k(s(vec2(2,2))))*.03125+(k(s(vec2(0,-2)))+k(s(vec2(-2,0)))+k(s(vec2(2,0)))+k(s(vec2(0,2))))*.0625; if(uF>.5){ float l=max(r.r,max(r.g,r.b)); r*=smoothstep(.55,2.2,l)*.9+.1; } o0=vec4(r,1.); }`,
);
const upMat = FS(
  { uT: { value: null }, uB: { value: null }, uP: { value: V2() }, uW: { value: .6 } },
  `uniform sampler2D uT,uB; uniform vec2 uP; uniform float uW; vec3 s(vec2 o){ return texture(uT,vUv+o*uP).rgb; } void main(){ vec3 c=s(vec2(0.))*4.+(s(vec2(-1,0))+s(vec2(1,0))+s(vec2(0,-1))+s(vec2(0,1)))*2.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)); o0=vec4(texture(uB,vUv).rgb+c/16.*uW,1.); }`,
);
const finMat = FS(
  {
    uC: { value: null },
    uB: { value: null },
    uCl: { value: null },
    uCab: { value: null },
    uCabOn: { value: 0 },
    uPrev: { value: null },
    uMix: { value: 0 },
    uSp: { value: V() },
    uAsp: { value: 1 },
    uTime: U.uTime,
    uEx: { value: 1 },
    uNight: U.uNight,
    uSh: { value: V2() },
    uFade: { value: 1 },
    uSunA: U.uSunA,
    uZ: { value: null },
    uWB: { value: WB },
  },
  /* glsl */ `
uniform sampler2D uC,uB,uCl,uCab,uPrev,uZ; uniform float uCabOn,uMix,uAsp,uTime,uEx,uNight,uFade; uniform vec3 uSp,uSunA,uWB; uniform vec2 uSh;
vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float disc(vec2 p,float r,float s){ return smoothstep(r,r*(1.-s),length(p)); }
void main(){
  vec3 c=texture(uC,vUv).rgb; c=max(c+(c*4.-texture(uC,vUv+vec2(uSh.x,0.)).rgb-texture(uC,vUv-vec2(uSh.x,0.)).rgb-texture(uC,vUv+vec2(0.,uSh.y)).rgb-texture(uC,vUv-vec2(0.,uSh.y)).rgb)*.10,c*.72);   // 해처럼 아주 밝은 것 둘레가 까맣게 패지 않게 한다
  c+=texture(uB,vUv).rgb*.13;
  if(uSp.z>0.){ float vis=0.; for(int i=0;i<5;i++){ vec2 u=uSp.xy+vec2(i==1?.006:i==2?-.006:0.,i==3?.008:i==4?-.008:0.); if(all(lessThan(abs(u-.5),vec2(.5)))) vis+=texture(uCl,u).a*step(.99999,texture(uZ,u).r)*step(texture(uC,u).a,.5)*.2; }
    if(vis>.01){ vec2 a=vec2(uAsp,1.),s=(uSp.xy-.5)*a,p=(vUv-.5)*a; vec3 f=vec3(0.); vec2 q=p+s*.45; f+=vec3(.25,.42,.9)*disc(q,.085,.25)*.05; q=p+s*.75; f+=vec3(.9,.5,.22)*disc(q,.045,.3)*.07; q=p+s*1.25; f+=vec3(.3,.8,.55)*disc(q,.14,.12)*.028; q=p-s*.45; f+=vec3(.9,.75,.4)*disc(q,.03,.5)*.06; q=p-s; float r=length(q),an=atan(q.y,q.x); f+=vec3(1.,.86,.66)*(.055/(1.+r*r*70.)+.02*exp(-r*5.)*(.6+.4*sin(an*6.+.6)*sin(an*11.))); f+=vec3(1.,.8,.6)*exp(-abs(q.y)*90.)*exp(-abs(q.x)*2.6)*.05; c+=f*vis*uSp.z*uSunA*.62; } }
  c*=uEx*uWB; if(uCabOn>.5){ vec4 k=texture(uCab,vUv); c=c*(1.-k.a)+k.rgb; }
  c=aces(c*1.12); c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.16); c=mix(c*vec3(.965,.99,1.035),c*vec3(1.012,1.,.985),smoothstep(.12,.8,l)); c=mix(c,c*c*(3.-2.*c),.22);
  vec2 q=(vUv-.5)*vec2(min(uAsp,1.5)*.82,1.); c*=1.-.26*smoothstep(.32,.95,length(q)); c+=(h1(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.016;
  if(uMix>0.) c=mix(c,texture(uPrev,vUv).rgb,uMix); o0=vec4(mix(vec3(.043,.078,.188),clamp(c,0.,1.),uFade),1.); }`,
);
const cpMat = FS({ uT: { value: null } }, 'uniform sampler2D uT; void main(){ o0=vec4(texture(uT,vUv).rgb,1.); }');
function sizePost(w, h) {
  hdr?.dispose();
  hdr?.depthTexture?.dispose();
  comp?.dispose();
  blooms.forEach((p) => p.forEach((b) => b.dispose()));
  blooms = [];
  hdr = new THREE.WebGLRenderTarget(w, h, {
    type: HF,
    samples: HQ ? 4 : 2,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  hdr.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  hdr.depthTexture.minFilter = hdr.depthTexture.magFilter = THREE.NearestFilter;
  comp = RT(w, h);
  let a = w >> 1, b = h >> 1;
  for (let i = 0; i < 6 && a > 8 && b > 8; i++) {
    blooms.push([RT(a, b), RT(a, b)]);
    a >>= 1;
    b >>= 1;
  }
  if (!ldr[0]) {
    ldr = [0, 1].map(() =>
      new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      })
    );
  }
  sizeClouds(w, h); // ldr 은 그릴 때 크기를 맞춘다: 겹치는 동안 앞 장면이 남아 있어야 한다
}
const post = { blur: .5, ppVP: new THREE.Matrix4(), ppO: V(), cut: true };
function dissolve(sec) {
  retune();
  hold = sec;
  holdT = sec;
  lf ^= 1;
  post.cut = true;
  cReset = 3;
} // 지금 화면을 붙잡아 두고 새 장면과 서서히 겹친다
const spv = V();
function render(cabinTex) {
  const w = hdr.width, h = hdr.height;
  renderer.info.reset();
  U.uInv.value.set(1 / w, 1 / h);
  mR.extractRotation(camera.matrixWorldInverse);
  apLut.uniforms.uIP.value.multiplyMatrices(camera.projectionMatrix, mR).invert();
  pass(skyLut, skyRT);
  pass(apLut, apRT);
  lightForClouds();
  camera.getWorldDirection(cloudU.uFwd.value);
  renderCloudShadow();
  renderer.setRenderTarget(hdr);
  renderer.setClearColor(0, 0);
  renderer.clear();
  renderer.render(scene, camera);
  if (sunLight.shadow.map) {
    uPs.value = sunLight.shadow.map.texture;
    uPsM.value.copy(sunLight.shadow.matrix);
    uPsC.value.set(
      plane.position.x,
      plane.position.y,
      plane.position.z,
      sunLight.castShadow && U.uSunG.value.x > .2 ? 1 : 0,
    );
  }
  const wasCut = !!cReset, cl = renderClouds(hdr.depthTexture), cm = compMat.uniforms;
  cm.uS.value = hdr.texture;
  cm.uZ.value = hdr.depthTexture;
  cm.uC.value = cl[0];
  cm.uN.value = cl[1];
  cm.uC1.value.set(1 / cRT.width, 1 / cRT.height);
  cm.uPVP.value.copy(post.ppVP);
  cm.uMv.value.copy(O).sub(post.ppO);
  cm.uBl.value = post.cut || wasCut || CALM ? 0 : post.blur;
  pass(compMat, comp);
  post.ppVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  post.ppO.copy(O);
  post.cut = false;
  let src = comp;
  blooms.forEach(([a], i) => {
    dnMat.uniforms.uT.value = src.texture;
    dnMat.uniforms.uP.value.set(1 / src.width, 1 / src.height);
    dnMat.uniforms.uF.value = i ? 0 : 1;
    pass(dnMat, a);
    src = a;
  });
  for (let i = blooms.length - 2; i >= 0; i--) {
    const u = upMat.uniforms;
    u.uT.value = src.texture;
    u.uB.value = blooms[i][0].texture;
    u.uP.value.set(1 / src.width, 1 / src.height);
    u.uW.value = [.55, .62, .7, .78, .85][i];
    pass(upMat, blooms[i][1]);
    src = blooms[i][1];
  }
  const f = finMat.uniforms;
  f.uC.value = comp.texture;
  f.uB.value = src.texture;
  f.uCl.value = cl[0];
  f.uZ.value = hdr.depthTexture;
  f.uCab.value = cabinTex || NO_NIGHT;
  f.uCabOn.value = cabinTex ? 1 : 0;
  f.uAsp.value = w / h;
  f.uSh.value.set(1 / w, 1 / h);
  spv.copy(U.uSun.value).multiplyScalar(100).add(camera.position);
  const fr = spv.clone().sub(camera.position).dot(cloudU.uFwd.value) > 0;
  spv.project(camera);
  f.uSp.value.set(
    spv.x * .5 + .5,
    spv.y * .5 + .5,
    fr && Math.abs(spv.x) < 1.15 && Math.abs(spv.y) < 1.15
      ? smooth(1.15, .85, Math.max(Math.abs(spv.x), Math.abs(spv.y)))
      : 0,
  );
  f.uPrev.value = ldr[lf ^ 1].texture;
  f.uMix.value = holdT > 0 ? smooth(0, 1, holdT / hold) : 0;
  if (ldr[lf].width !== w || ldr[lf].height !== h) ldr[lf].setSize(w, h);
  pass(finMat, ldr[lf]);
  cpMat.uniforms.uT.value = ldr[lf].texture;
  pass(cpMat, null);
}
