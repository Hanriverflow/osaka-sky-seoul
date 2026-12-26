// ---------------------------------------------------------------------
//  무대: 종이 위에 띄운 비행기. 이 페이지에서 길이 단위는 m 이다
// ---------------------------------------------------------------------
// 비행 페이지에서 적어 둔 이름과 탄 날을 읽어, 그날 탄 그 비행기로 보이게 한다
const gift = { name: NAME, date: DATE };
try { const g = JSON.parse(localStorage.getItem(KEY) || '{}'); if (typeof g.name === 'string' && g.name.trim()) gift.name = g.name; if (/^\d{4}-\d\d-\d\d$/.test(g.date)) gift.date = g.date; } catch { /* 저장소 사용 불가 */ }

// 종이는 페이지의 배경이다. 캔버스는 투명하게 두고 비행기와 그림자만 그린다
const canvas = $('gl'); tellLost(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0, 0); renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 2, 1200);
const PAPER_Y = -7.5;                           // 종이의 높이. 비행기는 그 위에 떠 있다
const SUN = V(.22, .9, -.42).normalize();       // 빛이 오는 쪽

// 햇빛. 날개가 몸통에 드리우는 그림자도 이 빛으로 그린다
const sun = new THREE.DirectionalLight('#fffaf2', 1.75); sun.position.copy(SUN).multiplyScalar(90); sun.castShadow = true; sun.shadow.mapSize.setScalar(HQ ? 2048 : 1024); scene.add(sun, sun.target);
{ const c = sun.shadow.camera; c.left = c.bottom = -27; c.right = c.top = 27; c.near = 50; c.far = 130; sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; }

// 비행기 표면에 비치는 둘레: 위는 천장에 단 길쭉한 조명, 옆은 그보다 어두운 벽, 아래는 햇빛을 받은 종이
// 조명은 기수에서 꼬리 쪽으로 길어서, 둥근 몸통 위에 가느다란 빛줄기로 비친다. 옆이 어두워야 몸통이 둥글어 보인다
{ const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`uniform vec3 uSun; varying vec3 vD; void main(){ vec3 d=normalize(vD);
      vec3 c=mix(vec3(.98,.87,.72)*.52, mix(vec3(.94,.95,.98)*.3, vec3(.96,.98,1.)*.55, smoothstep(.0,.8,d.y)), smoothstep(-.1,.1,d.y));
      float a=atan(d.x,max(d.y,.001)); c+=vec3(1.,.985,.96)*8.*smoothstep(.0,.25,d.y)*(1.-smoothstep(.05,.09,abs(abs(a)-.5)));
      c+=vec3(1.,.97,.92)*1.5*pow(max(dot(d,uSun),0.),9.);
      gl_FragColor=vec4(c,1.); }` })));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0, .1, 100).texture; pm.dispose(); }

// 종이에 떨어지는 그림자: 빛 쪽에서 본 비행기의 윤곽을 찍고, 흐리게 한 다음, 종이에 비춘다
const SH = HQ ? 1024 : 512, SH_R = 30, SOFT = .5;    // 그림판 크기, 찍는 범위(m), 가장자리가 번지는 정도(m)
const shCam = new THREE.OrthographicCamera(-SH_R, SH_R, SH_R, -SH_R, 10, 200); shCam.position.copy(SUN).multiplyScalar(90); shCam.lookAt(0, 0, 0); shCam.updateMatrixWorld();
const shRT = () => new THREE.WebGLRenderTarget(SH, SH, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
const shA = shRT(), shB = shRT(), shInk = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide, depthTest: false });
const blurM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, d: { value: V2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ float a=texture2D(t,vUv).a*.227027; a+=(texture2D(t,vUv+d*1.384615).a+texture2D(t,vUv-d*1.384615).a)*.316216; a+=(texture2D(t,vUv+d*3.230769).a+texture2D(t,vUv-d*3.230769).a)*.070270; gl_FragColor=vec4(0.,0.,0.,a); }' });
const blurS = new THREE.Scene(), blurC = new THREE.Camera();
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, blurM); m.frustumCulled = false; blurS.add(m); }
const paper = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  uniforms: { t: { value: shA.texture }, uM: { value: new THREE.Matrix4().multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse) }, uInk: { value: V(.34, .26, .19) }, uK: { value: .46 } },
  vertexShader: 'uniform mat4 uM; varying vec2 vS; void main(){ vec4 w=modelMatrix*vec4(position,1.); vS=(uM*w).xy*.5+.5; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'uniform sampler2D t; uniform vec3 uInk; uniform float uK; varying vec2 vS; void main(){ gl_FragColor=vec4(uInk,texture2D(t,vS).a*uK); }' }));
paper.rotation.x = -Math.PI / 2; paper.position.y = PAPER_Y; scene.add(paper);
// 부품을 흩어 놓으면 차지하는 자리가 넓어진다. 그림자를 찍는 범위도 그만큼 넓힌다. k = 1 이 다 모였을 때
let shR = SH_R;
function stageRange(k) {
  const r = SH_R * k; if (Math.abs(r - shR) < .02) return; shR = r; shCam.left = shCam.bottom = -r; shCam.right = shCam.top = r; shCam.updateProjectionMatrix(); paper.material.uniforms.uM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
  const c = sun.shadow.camera; c.left = c.bottom = -27 * k; c.right = c.top = 27 * k; c.updateProjectionMatrix();
}
function paperShadow() {
  paper.visible = false; scene.overrideMaterial = shInk; renderer.setRenderTarget(shA); renderer.render(scene, shCam); scene.overrideMaterial = null; paper.visible = true;
  const s = SOFT * SH / (7.83 * shR);           // 두 번 흐려서 번지는 폭이 SOFT 가 되는 걸음(점)
  for (const k of [2, 1]) for (const [from, to, x, y] of [[shA, shB, 1, 0], [shB, shA, 0, 1]]) { blurM.uniforms.t.value = from.texture; blurM.uniforms.d.value.set(x * k * s / SH, y * k * s / SH); renderer.setRenderTarget(to); renderer.render(blurS, blurC); }
  renderer.setRenderTarget(null);
}
