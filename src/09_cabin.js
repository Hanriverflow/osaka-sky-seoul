// ---------------------------------------------------------------------
//  객실: 창가 자리의 벽과 창틀, 덧창, 앞좌석, 창턱의 종이학 (단위 m, 창가 쪽이 +X, 꼬리 쪽이 +Z)
//  거리 함수로 모양을 만들어서 둥근 플라스틱의 부드러운 음영이 그대로 나온다
// ---------------------------------------------------------------------
const scrC = canv(640, 400), scrT = new THREE.CanvasTexture(scrC);
scrT.colorSpace = THREE.SRGBColorSpace;
scrT.flipY = false;
scrT.anisotropy = 8;
const cabMat = FS(
  {
    uIB: { value: new THREE.Matrix4() },
    uEye: { value: V() },
    uSb: { value: V() },
    uSc: { value: V() },
    uWl: { value: V() },
    uAm: { value: V() },
    uScr: { value: scrT },
    uPa: { value: .001 },
    uW: { value: 1 },
    uNight: U.uNight,
    uCold: { value: 0 },
  },
  /* glsl */ `
${NOISE}
uniform mat4 uIB; uniform vec3 uEye,uSb,uSc,uWl,uAm; uniform sampler2D uScr; uniform float uPa,uW,uNight,uCold;
const float Z0=8.02,Y0=.40,PW=.533,RI=1.84,XP=1.93; const vec3 CP=vec3(1.842,.243,7.955);
float rr2(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
float rbox(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return min(max(q.x,max(q.y,q.z)),0.)+length(max(q,0.))-r; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; } float smin(float a,float b,float k){ return -smax(-a,-b,k); }
vec2 win(vec3 p){ return vec2(p.z-Z0-PW*floor((p.z-Z0)/PW+.5),p.y-Y0); }
float d2(vec3 v){ return dot(v,v); }
float tri(vec3 p,vec3 a,vec3 b,vec3 c){ vec3 ba=b-a,pa=p-a,cb=c-b,pb=p-b,ac=a-c,pc=p-c,n=cross(ba,ac); return sqrt((sign(dot(cross(ba,n),pa))+sign(dot(cross(cb,n),pb))+sign(dot(cross(ac,n),pc))<2.)?min(min(d2(ba*clamp(dot(ba,pa)/d2(ba),0.,1.)-pa),d2(cb*clamp(dot(cb,pb)/d2(cb),0.,1.)-pb)),d2(ac*clamp(dot(ac,pc)/d2(ac),0.,1.)-pc)):dot(n,pa)*dot(n,pa)/d2(n)); }
vec3 craneP(vec3 p){ p-=CP; p.xz=mat2(.42,.91,-.91,.42)*p.xz; return vec3(-p.z,p.y,p.x)/.066; }
float crane(vec3 p){ float b=length(p-CP)-.062; if(b>.02) return b; vec3 q=craneP(p); q.z=abs(q.z);
  float d=tri(q,vec3(-.04,.12,0.),vec3(.2,.11,0.),vec3(.05,.46,.66)); d=min(d,tri(q,vec3(-.15,.06,0.),vec3(.25,.08,0.),vec3(.05,-.11,.13))); d=min(d,tri(q,vec3(.10,.0,.02),vec3(.25,.08,0.),vec3(.53,.62,0.))); d=min(d,tri(q,vec3(.53,.62,0.),vec3(.485,.51,0.),vec3(.68,.47,0.))); d=min(d,tri(q,vec3(-.15,.06,0.),vec3(.0,.0,.02),vec3(-.58,.55,0.))); return (d-.008)*.066; }
vec3 seatP(vec3 p){ float k=clamp(floor((1.42-p.x)/.475+.5),0.,2.); p-=vec3(1.42-.475*k,-.02,7.585); float c=.9925,s=.122; p.yz=mat2(c,-s,s,c)*p.yz; return p; }
vec2 map(vec3 p){
  float w=RI-length(vec2(p.x,p.y/1.035)); vec2 q=win(p),r; float s=clamp((XP-p.x)/.13,0.,1.); s*=s;
  if(p.x>0.){ float h=rr2(q,mix(vec2(.113,.163),vec2(.150,.206),s),mix(.085,.118,s)),h1=rr2(q,vec2(.150,.206),.118); float d=smax(w,-h*.92,.016); d=smin(d,max(abs(h1-.013)-.011,w-.0035),.005); r=vec2(d,1.);
    float sh=max(abs(p.x-1.899)-.0012,max(Y0+.126-p.y,h)),lp=max(length(max(abs(vec2(p.x-1.896,p.y-Y0-.126))-vec2(.004,.005),0.))-.002,h),z=min(sh,lp); if(z<r.x) r=vec2(z,2.); } else r=vec2(w,1.);
  vec3 a=seatP(p); float st=rbox(a,vec3(.222,.42,.048),.042); vec3 b=a-vec3(0.,.375,.018); b.z-=.45*b.x*b.x; st=smin(st,rbox(b,vec3(.185,.118,.05),.045),.02); st=max(st,-rbox(a-vec3(0.,.135,.056),vec3(.142,.094,.014),.012)); st=min(st,rbox(a-vec3(0.,-.17,.05),vec3(.18,.13,.014),.012)); if(st<r.x) r=vec2(st,3.);
  float ar=rbox(p-vec3(1.655,-.075,8.02),vec3(.03,.024,.30),.02); if(ar<r.x) r=vec2(ar,4.); float c=crane(p); if(c<r.x) r=vec2(c,5.); return r; }
vec3 nrm(vec3 p,float e){ vec2 k=vec2(1,-1); return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x); }
float sunWin(vec3 p){ if(uSb.x<.03) return 0.; float t=(XP-p.x)/uSb.x; if(t<0.) return 0.; vec3 q=p+uSb*t; float e=.0047*t+.0012,v=smoothstep(e,-e,rr2(win(q),vec2(.105,.155),.078))*smoothstep(e,-e,q.y-Y0-.122); t=(1.80-p.x)/uSb.x; if(t>0.){ q=p+uSb*t; v*=smoothstep(e,-e,rr2(win(q),vec2(.150,.206),.118)); } return v; }
void main(){
  vec4 v=uIB*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(v.xyz/v.w); d.x*=uW; vec3 o=uEye,p=o; float t=0.; vec2 m=vec2(1.,0.); bool ex=false,hit=false;
  for(int i=0;i<90;i++){ p=o+d*t; if(p.x>XP){ ex=true; break; } m=map(p); if(m.x<.00035+t*uPa*.35){ hit=true; break; } t+=m.x*.88; if(t>7.) break; }
  if(ex){ t=(XP-o.x)/d.x; p=o+d*t; vec2 q=win(p); float px=t*uPa*1.4/max(d.x,.2),e=rr2(q,vec2(.113,.163),.085); float rb=smoothstep(-.0065-px,-.0065+px,e);   // 유리 둘레의 고무 패킹
    float F=.03+.5*pow(1.-d.x,5.); vec3 c=(uAm*.10+uWl*.03)*F*(.7+.6*vn(vec2(p.z*9.,p.y*7.)))+vec3(.05,.035,.08)*uNight*F; float a=.03;
    float g=pow(max(dot(d,uSb),0.),24.)*.06+pow(max(dot(d,uSb),0.),300.)*.5; float sc=pow(vn(vec2(p.z*90.+p.y*30.,p.y*700.)),4.)*.7+pow(vn(vec2(p.z*800.,p.y*60.+p.z*40.)),5.)*.6+.12; c+=uSc*g*sc*.05; a+=sc*.03;
    // 겹유리의 숨구멍과 그 둘레에 핀 서리
    vec2 b=q-vec2(0.,-.112); float r=length(b),an=atan(b.y,b.x),fr=uCold*smoothstep(.030+.012*vn(vec2(an*3.,r*90.)),.004,r)*(.35+.65*vn(vec2(an*9.,r*420.)+3.)); fr+=uCold*smoothstep(-.030,-.004,e+.018*(vn(q*60.)-.5))*smoothstep(.45,.8,fbm(q*210.))*.5*smoothstep(.05,-.12,q.y); vec3 ice=uWl*.85+uSc*.045; c+=ice*fr*.55; a=min(a+fr*.5,.9);
    float hl=smoothstep(.0027+px,.0027-px,r); c=mix(c,vec3(.02)+uWl*.06,hl); a=mix(a,.92,hl); float rg=smoothstep(.0012+px,0.,abs(r-.0036)); c+=ice*rg*.25; a=max(a,rg*.5);
    c=mix(c,vec3(.014,.014,.016)*(uAm+uWl*.8)+uWl*.02*smoothstep(.0,-.006,e),rb); o0=vec4(c,mix(a,1.,rb)); return; }
  if(!hit){ o0=vec4(uAm*.05,1.); return; }
  vec3 n=nrm(p,.0006+t*.0004); float ao=0.; for(int i=1;i<5;i++){ float h=.012*float(i*i); ao+=clamp(map(p+n*h).x/h,0.,1.)*.25; } ao=.25+.75*ao; vec3 al=vec3(.76,.745,.71),em=vec3(0.); float sp=.22,gl=22.;
  if(m.y<1.5){ vec2 q=win(p); float h1=rr2(q,vec2(.150,.206),.118); if(h1<.026) al=vec3(.80,.79,.765); else { al*=.965+.06*vn(p.zy*900.); sp=.12; float gr=abs(fract((p.z-Z0)/(PW*2.)+.25)-.5)*PW*2.; al*=1.-.55*smoothstep(.0022,.0008,gr); if(p.y<-.02){ al=vec3(.44,.44,.45); al*=1.-.5*smoothstep(.0035,.001,abs(p.y+.02)); } }
    if(p.x<0.) em=uWl*1.5*smoothstep(.01,-.01,h1+.03); float up=smoothstep(.9,1.5,p.y); al=mix(al,vec3(.7),up); em+=mix(vec3(.02,.02,.022),vec3(.10,.045,.17),uNight)*smoothstep(1.05,1.5,p.y); }
  else if(m.y<2.5) al=vec3(.70,.69,.665)*(1.-.10*smoothstep(.3,.7,sin(p.y*900.)*.5+.5));
  else if(m.y<3.5){ vec3 a=seatP(p); al=vec3(.050,.066,.125)*(.85+.3*vn(a.xy*700.)); sp=.10; gl=9.; if(a.y>.285&&a.z>.0){ al=vec3(.70,.20,.13)*(.92+.16*vn(a.xy*900.)); sp=.05; float st=abs(a.y-.30); al*=1.-.3*smoothstep(.0016,.0006,abs(st-.004)); }
    vec2 s=a.xy-vec2(0.,.135); if(a.z>.035&&rr2(s,vec2(.142,.094),.012)<.001){ al=vec3(.012); sp=.5; gl=90.; float k=rr2(s,vec2(.128,.080),.006); if(k<0.) em=texture(uScr,vec2(.5+uW*s.x/.256,.5-s.y/.16)).rgb*mix(.62,.34,uNight); }
    if(a.y<-.03&&a.z>.05){ al=vec3(.33,.34,.37); sp=.2; gl=20.; } }
  else if(m.y<4.5){ al=vec3(.12,.125,.14); sp=.25; }
  else { vec3 q=craneP(p); al=mix(vec3(.93,.36,.27),vec3(.98,.62,.45),smoothstep(-.2,.6,q.y)); al=mix(al,vec3(.97,.93,.88),smoothstep(.62,.72,vn(q.xz*9.+q.y*5.))*.8); sp=.05; }
  vec3 E=uAm*ao*(.78+.22*n.y),S=vec3(0.); vec3 R=reflect(d,n);
  for(int k=-1;k<=1;k++){ vec3 l=vec3(XP-.01,Y0-.01,Z0+PW*(floor((p.z-Z0)/PW+.5)+float(k)))-p; float r2=dot(l,l); l/=sqrt(r2); E+=uWl*.36*max(l.x,0.)*max(dot(n,l)*.85+.15,0.)/(r2+.03)*mix(ao,1.,.4); S+=uWl*sp*pow(max(dot(R,l),0.),gl)*min(.03/(r2+.01),1.)*2.; }
  float s=sunWin(p+n*.002),nl=max(dot(n,uSb),0.); if(m.y>4.5) nl=max(nl,.45*max(-dot(n,uSb),0.)); E+=uSc*s*nl; S+=uSc*s*sp*pow(max(dot(R,uSb),0.),gl*2.)*.4;
  o0=vec4(al*E*.3183+S*ao+em,1.); }`,
);
let cabRT = null, scrAt = -99;
function drawScreen(cur) { // 앞좌석 화면: 지금 어디쯤인지
  const c = scrC.getContext('2d'),
    W = 640,
    H = 400,
    f = clamp(cur.s / F.path.total),
    g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#123a6b');
  g.addColorStop(1, '#0b2142');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const X = (lo) => 60 + (lo - 126) / 10 * 520, Y = (la) => 250 - (la - 34.2) / 3.6 * 150;
  c.fillStyle = 'rgba(120,190,160,.5)';
  for (
    const P of [[[126, 37.9], [128.4, 38.4], [129.5, 37], [129.5, 35.6], [128.6, 34.9], [126.4, 34.4], [126.5, 36.6], [
      126,
      37.9,
    ]], [
      [130.9, 34],
      [131, 34.6],
      [132.7, 35.5],
      [134.2, 35.6],
      [135.9, 35.9],
      [137.4, 36.6],
      [137.6, 34.6],
      [135.8, 33.5],
      [135.1, 34.3],
      [134.9, 34.7],
      [133.5, 34.4],
      [130.9, 34],
    ]]
  ) {
    c.beginPath();
    P.forEach(([a, b], i) => i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)));
    c.closePath();
    c.fill();
  }
  const pt = (k) => {
    const p = F.posAt(F.path.total * k);
    return [X(p.lon), Y(p.lat)];
  };
  c.lineWidth = 5;
  c.lineCap = 'round';
  for (const [a, b, col] of [[0, 1, 'rgba(255,255,255,.35)'], [0, f, '#ffb27d']]) {
    c.strokeStyle = col;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const p = pt(a + (b - a) * i / 60);
      i ? c.lineTo(...p) : c.moveTo(...p);
    }
    c.stroke();
  }
  const p = pt(f), q = pt(Math.min(1, f + .01));
  c.save();
  c.translate(...p);
  c.rotate(Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2);
  c.fillStyle = '#fff';
  c.beginPath();
  for (
    const [x, y] of [
      [0, -20],
      [4, -6],
      [20, 6],
      [20, 10],
      [4, 5],
      [3, 14],
      [8, 19],
      [0, 17],
      [-8, 19],
      [-3, 14],
      [-4, 5],
      [-20, 10],
      [-20, 6],
      [-4, -6],
    ]
  ) c.lineTo(x, y);
  c.closePath();
  c.fill();
  c.restore();
  const T = (s, x, y, z, col, al = 'left', w = 600) => {
    c.font = `${w} ${z}px "Gowun Batang", AppleMyungjo, "Noto Serif KR", serif`;
    c.fillStyle = col;
    c.textAlign = al;
    c.fillText(s, x, y);
  };
  T(shipOf(), 36, 58, 34, '#fff', 'left', 700);
  T('오사카 → 인천', W - 36, 56, 25, '#cfe0f4', 'right');
  T('오사카', X(135.24), Y(34.43) + 34, 20, '#fff', 'center');
  T('인천', X(126.45), Y(37.46) - 18, 20, '#fff', 'center');
  c.fillStyle = 'rgba(255,255,255,.10)';
  c.fillRect(0, H - 92, W, 92);
  const mn = Math.max(0, Math.round((T_END - cur.t) / 60));
  [['높이', `${fmt(cur.y > .02 ? cur.alt * .3048 : 0)}m`], ['빠르기', `${fmt(cur.gs * 1.852)}km/h`], [
    '도착까지',
    mn ? `${mn}분` : '곧',
  ]].forEach(([a, b], i) => {
    const x = 110 + i * 210;
    T(a, x, H - 58, 18, '#a9c1de', 'center');
    T(b, x, H - 24, 29, '#fff', 'center', 700);
  });
  scrT.needsUpdate = true;
}
const cq = new THREE.Quaternion(), cm1 = new THREE.Matrix4(), cm2 = new THREE.Matrix4();
function renderCabin(cur) {
  const w = Math.max(8, HQ ? hdr.width : hdr.width >> 1),
    h = Math.max(8, HQ ? hdr.height : hdr.height >> 1),
    u = cabMat.uniforms,
    s = NOW.w || fly.side;
  if (!cabRT || cabRT.width !== w || cabRT.height !== h) {
    cabRT?.dispose();
    cabRT = RT(w, h);
  }
  if (Math.abs(cur.t - scrAt) > 12) {
    scrAt = cur.t;
    drawScreen(cur);
  }
  cm1.extractRotation(camera.matrixWorldInverse);
  cm2.makeRotationFromQuaternion(plane.quaternion);
  u.uIB.value.multiplyMatrices(camera.projectionMatrix, cm1).multiply(cm2).invert();
  cq.copy(plane.quaternion).invert();
  u.uW.value = s;
  tmpA.copy(camera.position).sub(plane.position).applyQuaternion(cq).multiplyScalar(1000);
  u.uEye.value.set(tmpA.x * s, tmpA.y - SEAT.y + CAB_EYE.y, tmpA.z - SEAT.z + CAB_EYE.z);
  u.uPa.value = 2 * Math.tan(camera.fov * D2R / 2) / h;
  tmpA.copy(U.uSun.value).applyQuaternion(cq);
  u.uSb.value.set(tmpA.x * s, tmpA.y, tmpA.z);
  u.uSc.value.copy(U.uSunA.value).multiply(WB).multiplyScalar(.8 * skyNow.vis);
  const n = U.uNight.value, a = U.uAmbA.value;
  u.uWl.value.set(a.x, a.y, a.z).multiplyScalar(.45 / Math.PI).addScaledVector(gndC, .75).multiply(WB);
  const L = u.uWl.value;
  u.uAm.value.set(L.x, L.y, L.z).multiplyScalar(2.1).addScaledVector(
    u.uSc.value,
    lerp(.17, .30, smooth(-.05, .2, tmpA.x * s)),
  );
  u.uAm.value.x *= 1.09;
  u.uAm.value.z *= .90;
  u.uAm.value.x += lerp(.055, .20, n);
  u.uAm.value.y += lerp(.050, .15, n);
  u.uAm.value.z += lerp(.044, .27, n);
  u.uCold.value = smooth(5, 9.5, cur.y);
  pass(cabMat, cabRT);
  return cabRT.texture;
}
