// ---------------------------------------------------------------------
//  계산 도구와 기본값
// ---------------------------------------------------------------------
import * as THREE from 'three';

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, f) => a + (b - a) * f;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const n360 = a => ((a % 360) + 360) % 360, n180 = a => { a = n360(a); return a > 180 ? a - 360 : a; };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const TOUCH = matchMedia('(pointer: coarse)').matches, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HQ = !TOUCH;                              // 휴대폰에서는 가벼운 설정으로 그린다
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), C = h => new THREE.Color(h);
// 120Hz 처럼 빠른 화면에서는 두 번에 한 번만 그린다. 들쭉날쭉한 90장보다 고른 60장이 매끄럽고, 기기도 덜 뜨거워진다. 화면이 갱신될 때마다 부르면, 이번에 그릴 차례인지 알려 준다
const pacer = from => { let last = from, n = 0, every = 1; const gaps = []; return now => { const d = now - last; last = now; if (d > 3 && d < 60 && gaps.push(d) > 40) { gaps.sort((a, b) => a - b); every = Math.max(1, Math.floor(16.67 / gaps[10] + .35)); gaps.length = 0; } return ++n % every === 0; }; };
// 휴대폰에서 다른 앱을 오래 쓰다 돌아오면 브라우저가 그래픽 자원을 거둬 가서 그림이 멈출 때가 있다. 그때 알리고, 새로고침할 때까지 지우지 않는다
const tellLost = canvas => canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); const m = $('msg'); m.textContent = '화면이 멈췄어요. 새로고침하면 다시 볼 수 있어요.'; m.classList.add('on'); m.style.opacity = 1; });
// 비행기에 적는 이름과 탄 날의 기본값, 그리고 고친 내용을 브라우저에 저장할 때 쓰는 이름
const NAME = '', DATE = '', KEY = 'osaka-sky-seoul';
