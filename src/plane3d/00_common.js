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
// 비행기에 적는 이름과 탄 날의 기본값, 그리고 고친 내용을 브라우저에 저장할 때 쓰는 이름
const NAME = '', DATE = '', KEY = 'osaka-sky-seoul';
