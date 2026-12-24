// ---------------------------------------------------------------------
//  하늘: 해, 달, 별, 새털구름
// ---------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  uniforms: {
    ...U,
    uDisc: { value: 1 },
    uGnd: { value: V(.1, .1, .1) },
    uSkK: { value: V(1, 1, 1) },
    uSunH: { value: V() },
    uAmbH: { value: V() },
  },
  side: THREE.BackSide,
  depthWrite: false,
  depthTest: false,
  vertexShader:
    'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: /* glsl */ `${SKYF}${APF}${NOISE}
  uniform vec3 uMoon,uMoonSun,uSunA,uSunH,uAmbH,uE,uOrg,uCam,uGnd,uSkK; uniform float uTime,uWT,uDisc,uMoonLit,uMoonOn; varying vec3 vD;
  float stars(vec3 d,float sc,float th){ vec3 a=abs(d); vec2 uv; float f; if(a.x>a.y&&a.x>a.z){uv=d.yz/a.x;f=d.x>0.?1.:2.;}else if(a.y>a.z){uv=d.xz/a.y;f=3.;}else{uv=d.xy/a.z;f=d.z>0.?4.:5.;}
    uv=uv*sc+f*37.; vec2 i=floor(uv),r=h22(i); float on=step(th,h12(i+11.)); vec2 q=fract(uv)-.2-.6*r; float m=h12(i+3.); return on*smoothstep(.09,.0,length(q))*(.25+1.6*m*m*m)*(.75+.25*sin(uTime*(1.5+3.*m)+m*60.)); }
  void main(){
    vec3 d=normalize(vD),c=skyL(d)*uSkK; float hz=sqrt(uCamR*uCamR-${
    (RG * RG).toFixed(1)
  })/uCamR,up=smoothstep(-.04,.16,d.y+hz);
    if(uDisc>.5){
      float mu=dot(d,uSun); c+=uSunA*(260.*smoothstep(.999984,.999991,mu)+.9*pow(max(mu,0.),2600.)+.05*pow(max(mu,0.),260.));
      float st=pow(uNight,2.1)*up; if(st>.01){ c+=st*vec3(.85,.92,1.)*(stars(d,70.,.86)+.45*stars(d,170.,.8)); float mw=exp(-pow(dot(d,normalize(vec3(.55,.25,.8)))*3.6,2.)); c+=st*mw*vec3(.022,.025,.042)*(.4+vn(d.xz*9.+d.y*7.)); }
      float m=dot(d,uMoon); if(uMoonOn>0.&&m>.9995){ vec3 r=normalize(cross(uMoon,vec3(0,1,0))),t=cross(r,uMoon); vec2 q=vec2(dot(d,r),dot(d,t))/.0125; float k=dot(q,q);
        if(k<1.){ vec3 nn=normalize(q.x*r+q.y*t-sqrt(1.-k)*uMoon); float li=smoothstep(-.06,.12,dot(nn,uMoonSun)),ma=.62+.38*smoothstep(.3,.7,vn(q*2.3+4.)*.65+vn(q*5.+9.)*.35); c=mix(c,c*.6+vec3(1.,.95,.84)*ma*li*2.1,smoothstep(1.,.93,k)*uMoonOn); } }
      c+=uMoonOn*uMoonLit*uNight*vec3(.5,.56,.7)*(.05*pow(max(m,0.),90.)+.16*pow(max(m,0.),1400.));
      // 12.5km 위 새털구름. 아주 옅은 곳까지 다 칠해야 가장자리가 끊겨 보이지 않는다
      if(d.y>-hz*.98){ float b=uCamR*d.y,R=${
    (RG + 12.5).toFixed(1)
  },t=-b+sqrt(max(b*b-uCamR*uCamR+R*R,0.)); if(t<230.){ vec2 q=(uOrg.xz+uCam.xz+d.xz*t); q+=vec2(uWT*.02,0.); vec2 w=mat2(.8,.6,-.6,.8)*q; w+=11.*(vec2(fbm(w*.035),fbm(w*.035+31.))-.5); float k=fbm(w*vec2(.024,.075)),e=fbm(w*vec2(.12,.4)+11.); e=mix(e,fbm(w*vec2(.5,1.5)+5.),.35*smoothstep(70.,20.,t)); float a=smoothstep(.44,.86,k*.70+e*.42)*smoothstep(.42,.68,fbm(q*.011+3.))*mix(.62,.26,smoothstep(6.,11.,uCamR-6371.)); a*=1.-smoothstep(90.,220.,t);
        if(a>0.){ vec3 L,T; apAt(gl_FragCoord.xy*uInv,t,L,T); float mu2=mu*mu,ph=.30+.10*mu2+1.6*pow(max(mu,0.),24.); vec3 cc=uSunH*ph*.86+uAmbH*.30; c=mix(c,cc*T+L*.6,a*(1.-.55*uNight)); } } }
    } else { c=mix(c,c*.35+uGnd,smoothstep(-hz+.01,-hz-.22,d.y)); }
    gl_FragColor=vec4(c,0.);
  }`,
});
const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMat);
dome.frustumCulled = false;
dome.renderOrder = -10;
scene.add(dome);

// 밤하늘 바탕색과, 해가 낮아질수록 눈이 어둠에 익숙해지는 정도
const curve = (pts, x) => {
  let i = 1;
  while (i < pts.length - 1 && x > pts[i][0]) i++;
  const [a, u] = pts[i - 1], [b, v] = pts[i];
  return lerp(u, v, clamp((x - a) / (b - a)));
};
const EXPO = [[-16, 16], [-9, 16], [-6, 13], [-3, 6.6], [0, 2.3], [5, 1.6], [12, 1.42], [34, 1.22], [90, 1]].map((
    [a, b],
  ) => [a, Math.log(b)]
  ),
  E0 = 6.6,
  WB = V(1, 1, 1); // WB: 한낮의 흰색을 희게 맞추는 카메라 색 보정
const sunLight = new THREE.DirectionalLight('#fff', 1), fill = new THREE.DirectionalLight('#fff3e4', .1);
scene.add(sunLight, sunLight.target, fill, fill.target);
sunLight.castShadow = true;
sunLight.shadow.mapSize.setScalar(HQ ? 2048 : 1024);
{
  const c = sunLight.shadow.camera;
  c.left = c.bottom = -.027;
  c.right = c.top = .027;
  c.near = .02;
  c.far = .14;
  sunLight.shadow.bias = -.0012;
  sunLight.shadow.normalBias = .00003;
  sunLight.shadow.radius = 1.6;
}
const skyNow = { sunAlt: 0, moonAlt: 0, lit: 0, sunAz: 0, moonAz: 0, vis: 1 };
let skyShift = 0; // skyShift(초): 도착한 뒤 밤이 될 때까지 하늘만 빠르게 돌린다
const tv = V(), NZ = V(.0052, .0112, .0335), NH = V(.024, .040, .076), MOONC = C('#8fa6dc');
function updateSky(cur) {
  const sm = sunMoon(jd0() + (cur.t + skyShift) / 86400, cur.lat, cur.lon),
    h = Math.max(camAbs.y, .002),
    dip = Math.acos(RG / (RG + h)) * R2D,
    e = sm.sun.alt;
  Object.assign(skyNow, { sunAlt: e, sunAz: sm.sun.az, moonAlt: sm.moon.alt, moonAz: sm.moon.az, lit: sm.lit });
  dirOf(e, sm.sun.az, U.uSun.value);
  dirOf(sm.moon.alt, sm.moon.az, U.uMoon.value);
  U.uMoonSun.value.copy(U.uSun.value);
  U.uCamR.value = RG + h;
  const mu = U.uSun.value.y, x = Math.exp(curve(EXPO, e)) * E0, n = smooth(-2.5, -10.5, e);
  U.uE.value.setScalar(x);
  U.uNight.value = n;
  sunTrans(.01, mu, U.uSunG.value).multiplyScalar(x);
  sunTrans(cur.y, mu, U.uSunA.value).multiplyScalar(x);
  sunTrans(2.6, mu, U.uSunC.value).multiplyScalar(x);
  sunTrans(12.5, mu, skyMat.uniforms.uSunH.value).multiplyScalar(x);
  skyIrr(11, mu, skyMat.uniforms.uAmbH.value).multiplyScalar(x);
  {
    const c = U.uSunC.value, k = .72 * smooth(7, 24, e), g = Math.max(c.y, 1e-3);
    if (k > 0) WB.set((g / Math.max(c.x, 1e-3)) ** k, 1, (g / Math.max(c.z, 1e-3)) ** (k * .8));
    else WB.set(1, 1, 1);
  }
  const moonL = n * sm.lit * smooth(0, 14, sm.moon.alt), nb = .06 * n + .085 * moonL;
  for (const [u, k] of [[U.uAmbG, .02], [U.uAmbC, 2.6], [U.uAmbA, cur.y]]) {
    skyIrr(k, mu, u.value).multiplyScalar(x);
    u.value.x += .22 * nb * 3;
    u.value.y += .31 * nb * 3;
    u.value.z += .62 * nb * 3;
  }
  {
    const tw = smooth(3, -1.5, e) * smooth(-10, -3.5, e);
    U.uLamp.value = smooth(5, -6, e);
    U.uCu.value = 1 - .86 * smooth(9, -1.5, e);
    U.uDeck.value = smooth(4695, 4640, cur.t);
    U.uAmbG.value.multiplyScalar(1 + 1.5 * tw);
    U.uAmbC.value.multiplyScalar(1 + .9 * tw);
    U.uAmbC.value.x += .55 * tw;
    U.uAmbC.value.y += .30 * tw;
    U.uAmbC.value.z += .42 * tw;
  } // 해 진 뒤 노을이 땅과 구름을 물들이는 빛. uLamp: 불이 켜진 정도
  U.uZen.value.copy(NZ).multiplyScalar(n * (.8 + .9 * moonL));
  U.uHor.value.copy(NH).multiplyScalar(n * (.8 + .8 * moonL));
  {
    const k = smooth(3, 10, h) * smooth(2, 14, e);
    skyMat.uniforms.uSkK.value.set(1 + .28 * k, 1 + .62 * k, 1 + .42 * k);
  }
  U.uMoonLit.value = sm.lit;
  U.uMoonOn.value = smooth(-dip - .5, -dip + 1.5, sm.moon.alt) * (.35 + .65 * n);
  const s = U.uSunA.value, m = Math.max(s.x, s.y, s.z, 1e-4), moonS = m < .12 && moonL > .05;
  sunLight.color.setRGB(s.x / m, s.y / m, s.z / m);
  sunLight.intensity = m * skyNow.vis;
  if (moonS) {
    sunLight.color.copy(MOONC);
    sunLight.intensity = 1.15 * moonL;
  }
  sunLight.target.position.copy(plane.position);
  sunLight.position.copy(plane.position).addScaledVector(moonS ? U.uMoon.value : U.uSun.value, .08);
  fill.intensity = .035 * x * (1 - n) * lerp(.55, 1, smooth(-1, 6, e)) + .42 * n;
  fill.position.copy(camera.position);
  fill.target.position.copy(plane.position);
}
const pmrem = new THREE.PMREMGenerator(renderer),
  envScene = new THREE.Scene(),
  envDome = new THREE.Mesh(dome.geometry, skyMat);
envDome.frustumCulled = false;
envScene.add(envDome);
let envRT = null, envT = -9;
const envK = [], gndC = V(.05, .06, .06);
function updateEnv(cur, now, force) { // 비행기 표면에 비치는 하늘과 땅
  const sea = groundRaw(cur.x, cur.z) < 1,
    w = wxAt(cur.x, cur.z),
    cl = smooth(.35, .8, w[0]) * smooth(w[1] - .2, w[1] + .6, cur.y),
    sG = U.uSunG.value,
    aG = U.uAmbG.value,
    mu = Math.max(U.uSun.value.y, 0),
    sC = U.uSunC.value,
    aC = U.uAmbC.value;
  const alb = sea ? [.022, .045, .075] : [.13, .125, .085],
    g = (k) =>
      lerp(
        alb[k] * (sG.getComponent(k) * mu + aG.getComponent(k)),
        .68 * (sC.getComponent(k) * Math.max(mu, .1) + aC.getComponent(k)) * (cur.y > w[1] ? 1 : .4),
        cl,
      ) / Math.PI;
  tv.set(g(0), g(1), g(2));
  if (!force) tv.lerp(gndC, .9);
  gndC.copy(tv);
  const key = [skyNow.sunAlt, cur.y, gndC.x * 40, gndC.y * 40, gndC.z * 40];
  if (!force && (now - envT < 420 || key.every((v, i) => Math.abs(v - envK[i]) < .45))) return;
  envT = now;
  envK.splice(0, 9, ...key);
  skyMat.uniforms.uDisc.value = 0;
  skyMat.uniforms.uGnd.value.copy(gndC);
  const rt = pmrem.fromScene(envScene, 0, .1, 100);
  skyMat.uniforms.uDisc.value = 1;
  scene.environment = rt.texture;
  scene.environmentIntensity = 1;
  envRT?.dispose();
  envRT = rt;
}
