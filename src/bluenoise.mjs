// 구름의 알갱이 무늬를 고르게 흩는 데 쓰는 블루 노이즈(64x64)를 만든다:  node src/bluenoise.mjs
import fs from 'fs';
const N = 64, S = 1.9, L = N * N;
const G = new Float64Array(L);
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const dx = Math.min(x, N - x), dy = Math.min(y, N - y);
    G[y * N + x] = Math.exp(-(dx * dx + dy * dy) / (2 * S * S));
  }
}
let seed = 12345;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const E = new Float64Array(L), B = new Uint8Array(L);
const add = (i, s) => {
  const cx = i % N, cy = i / N | 0;
  for (let y = 0; y < N; y++) {
    const yy = ((y - cy) + N) % N * N;
    for (let x = 0; x < N; x++) E[y * N + x] += s * G[yy + ((x - cx) + N) % N];
  }
};
const n0 = Math.floor(L * .1);
let c = 0;
while (c < n0) {
  const i = rnd() * L | 0;
  if (!B[i]) {
    B[i] = 1;
    add(i, 1);
    c++;
  }
}
const tight = () => {
    let b = -1, m = -1e9;
    for (let i = 0; i < L; i++) {
      if (B[i] && E[i] > m) {
        m = E[i];
        b = i;
      }
    }
    return b;
  },
  vd = () => {
    let b = -1, m = 1e9;
    for (let i = 0; i < L; i++) {
      if (!B[i] && E[i] < m) {
        m = E[i];
        b = i;
      }
    }
    return b;
  };
for (;;) {
  const t = tight();
  B[t] = 0;
  add(t, -1);
  const v = vd();
  B[v] = 1;
  add(v, 1);
  if (v === t) break;
}
const R = new Int32Array(L), B0 = B.slice(), E0 = E.slice();
let r = n0 - 1;
while (r >= 0) {
  const t = tight();
  B[t] = 0;
  add(t, -1);
  R[t] = r--;
}
B.set(B0);
E.set(E0);
r = n0;
while (r < L) {
  const v = vd();
  B[v] = 1;
  add(v, 1);
  R[v] = r++;
}
const out = Buffer.alloc(L);
for (let i = 0; i < L; i++) out[i] = Math.floor(R[i] / L * 256);
fs.writeFileSync(new URL('bluenoise.b64', import.meta.url), out.toString('base64'));
console.log(out.toString('base64').length);
