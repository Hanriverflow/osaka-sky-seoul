// 센티넬-2 공개 자료(AWS 의 sentinel-cogs)에서 필요한 조각만 읽는 도구. 외부 라이브러리를 쓰지 않는다
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const D2R = Math.PI / 180, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const CACHE = process.env.MAP_CACHE || path.join(path.dirname(fileURLToPath(import.meta.url)), 'cache');
export const net = { bytes: 0, count: 0 };

// ---------------------------------------------------------------------
//  내려받기: 받은 조각은 cache/ 에 두고 다시 쓴다. OFFLINE=1 이면 받아 둔 것만 쓴다
// ---------------------------------------------------------------------
let live = 0;
const line = [];
async function range(url, start, size) {
  const file = path.join(CACHE, 'cache', crypto.createHash('sha1').update(`${url}:${start}:${size}`).digest('hex'));
  if (fs.existsSync(file)) return fs.readFileSync(file);
  if (process.env.OFFLINE) throw Error(`받아 두지 않은 조각입니다: ${url} ${start}`);
  if (live >= 8) await new Promise((r) => line.push(r));
  live++;
  try {
    for (let k = 0;; k++) {
      try {
        const r = await fetch(url, {
          headers: { Range: `bytes=${start}-${start + size - 1}` },
          signal: AbortSignal.timeout(45000),
        });
        if (r.status !== 206) throw Error(`${url} ${r.status}`);
        const b = Buffer.from(await r.arrayBuffer());
        net.bytes += b.length;
        net.count++;
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(`${file}.${process.pid}`, b);
        fs.renameSync(`${file}.${process.pid}`, file);
        return b;
      } catch (e) {
        if (k > 3) throw e;
        await sleep(400 * 2 ** k);
      }
    }
  } finally {
    live--;
    line.shift()?.();
  }
}

// ---------------------------------------------------------------------
//  클라우드 최적화 GeoTIFF: 머리 정보를 읽고, 필요한 해상도의 필요한 칸만 푼다
// ---------------------------------------------------------------------
const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8, 16: 8 };
export class Cog {
  constructor(url) {
    this.url = url;
    this.blocks = new Map();
  }
  open() {
    return this.opening ??= this.#open();
  }
  async #open() {
    let b = await range(this.url, 0, 65536), d = new DataView(b.buffer, b.byteOffset, b.length);
    const le = b[0] === 0x49,
      need = async (e) => {
        if (e > b.length) {
          b = await range(this.url, 0, Math.ceil(e / 65536 + 1) * 65536);
          d = new DataView(b.buffer, b.byteOffset, b.length);
        }
      };
    this.levels = [];
    for (let o = d.getUint32(4, le); o;) {
      await need(o + 2 + 40 * 12);
      const n = d.getUint16(o, le), t = {};
      for (let i = 0; i < n; i++) {
        const e = o + 2 + i * 12,
          tag = d.getUint16(e, le),
          type = d.getUint16(e + 2, le),
          count = d.getUint32(e + 4, le),
          size = (SIZE[type] || 1) * count,
          p = size <= 4 ? e + 8 : d.getUint32(e + 8, le);
        await need(p + size);
        t[tag] = Array.from(
          { length: count },
          (_, k) =>
            type === 3
              ? d.getUint16(p + k * 2, le)
              : type === 4
              ? d.getUint32(p + k * 4, le)
              : type === 12
              ? d.getFloat64(p + k * 8, le)
              : d.getUint8(p + k),
        );
      }
      const w = t[256][0], h = t[257][0];
      if (!(t[254]?.[0] & 4)) {
        this.levels.push({
          w,
          h,
          tw: t[322][0],
          th: t[323][0],
          nx: Math.ceil(w / t[322][0]),
          bits: t[258][0],
          ch: t[277][0],
          pred: t[317]?.[0] || 1,
          comp: t[259][0],
          off: t[324],
          len: t[325],
        });
      }
      if (t[33550]) {
        this.px = t[33550][0];
        this.x0 = t[33922][3];
        this.y0 = t[33922][4];
      }
      o = d.getUint32(o + 2 + n * 12, le);
    }
    for (const l of this.levels) l.res = this.px * this.levels[0].w / l.w;
    return this;
  }
  // 한 점이 res(m) 이하인 층 가운데 가장 거친 것
  pick(res) {
    let L = 0;
    this.levels.forEach((l, i) => {
      if (l.res <= res * 1.15) L = i;
    });
    return L;
  }
  block(L, i) {
    const l = this.levels[L], key = `${L}/${i}`;
    let p = this.blocks.get(key);
    if (p) {
      this.blocks.delete(key);
      this.blocks.set(key, p);
      return p;
    }
    p = (async () => {
      const Arr = l.bits === 16 ? Uint16Array : Uint8Array;
      if (!l.len[i]) return new Arr(l.tw * l.th * l.ch);
      const z = await range(this.url, l.off[i], l.len[i]),
        raw = l.comp === 1 ? z : await new Promise((ok, no) => zlib.inflate(z, (e, v) => e ? no(e) : ok(v)));
      const row = l.tw * l.ch,
        a = l.bits === 16
          ? new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + l.th * row * 2))
          : new Uint8Array(raw);
      if (l.pred === 2) {
        for (let y = 0; y < l.th; y++) {
          for (let q = y * row + l.ch, e = (y + 1) * row; q < e; q++) a[q] += a[q - l.ch];
        }
      }
      return a;
    })();
    this.blocks.set(key, p);
    if (this.blocks.size > 24) this.blocks.delete(this.blocks.keys().next().value);
    return p;
  }
  // 픽셀 상자 하나를 이어 붙여 돌려준다. want(칸) 이 거짓인 칸은 받지 않고 0 으로 둔다
  async window(L, x0, y0, x1, y1, want = () => true) {
    const l = this.levels[L];
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(l.w - 1, x1);
    y1 = Math.min(l.h - 1, y1);
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1,
      a = new (l.bits === 16 ? Uint16Array : Uint8Array)(Math.max(0, w * h * l.ch)),
      jobs = [];
    if (w > 0 && h > 0) {
      for (let by = y0 / l.th | 0; by <= (y1 / l.th | 0); by++) {
        for (let bx = x0 / l.tw | 0; bx <= (x1 / l.tw | 0); bx++) {
          if (want(bx, by, l)) {
            jobs.push(
              this.block(L, by * l.nx + bx).then((b) => {
                const ax = Math.max(x0, bx * l.tw), bx1 = Math.min(x1 + 1, (bx + 1) * l.tw);
                for (let y = Math.max(y0, by * l.th); y < Math.min(y1 + 1, (by + 1) * l.th); y++) {
                  const s = ((y - by * l.th) * l.tw + ax - bx * l.tw) * l.ch;
                  a.set(b.subarray(s, s + (bx1 - ax) * l.ch), ((y - y0) * w + ax - x0) * l.ch);
                }
              }),
            );
          }
        }
      }
    }
    await Promise.all(jobs);
    return { a, x0, y0, w, h, ch: l.ch };
  }
}

// ---------------------------------------------------------------------
//  좌표
// ---------------------------------------------------------------------
export function utm(lat, lon, zone) { // 위도·경도 → UTM (WGS84)
  const a = 6378137,
    f = 1 / 298.257223563,
    e2 = f * (2 - f),
    ep = e2 / (1 - e2),
    k0 = .9996,
    p = lat * D2R,
    l = (lon - (zone * 6 - 183)) * D2R,
    s = Math.sin(p),
    c = Math.cos(p),
    t = Math.tan(p) ** 2,
    C = ep * c * c,
    A = l * c,
    N = a / Math.sqrt(1 - e2 * s * s);
  const M = a *
    ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p -
      (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) +
      (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
  return [
    k0 * N * (A + (1 - t + C) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * C - 58 * ep) * A ** 5 / 120) + 5e5,
    k0 *
    (M +
      N * Math.sqrt(t) * Math.sign(p) *
        (A * A / 2 + (5 - t + 9 * C + 4 * C * C) * A ** 4 / 24 +
          (61 - 58 * t + t * t + 600 * C - 330 * ep) * A ** 6 / 720)),
  ];
}
export const lonOf = (z, x) => x / 2 ** z * 360 - 180,
  latOf = (z, y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) / D2R;

// ---------------------------------------------------------------------
//  장면 요약(한 점 160m): 가장자리와 구름에서 0 이 되는 가중치 w, 색 t, 근적외선 n
// ---------------------------------------------------------------------
export const href = (id) => {
  const [, c, d] = id.split('_');
  return `https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/${+c.slice(0, 2)}/${c[2]}/${
    c.slice(3)
  }/${d.slice(0, 4)}/${+d.slice(4, 6)}/${id}/`;
};
export const N = 687, SPAN = 109800;
const NN = N * N,
  ss = (a, b, x) => {
    x = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
export { ss };
function distance(bad, border) {
  const d = new Float32Array(NN).fill(1e4),
    g = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? (border ? 0 : 1e4) : d[y * N + x];
  for (let i = 0; i < NN; i++) if (bad[i]) d[i] = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      d[i] = Math.min(d[i], g(x - 1, y) + 1, g(x, y - 1) + 1, g(x - 1, y - 1) + 1.41, g(x + 1, y - 1) + 1.41);
    }
  }
  for (let y = N - 1; y >= 0; y--) {
    for (let x = N - 1; x >= 0; x--) {
      const i = y * N + x;
      d[i] = Math.min(d[i], g(x + 1, y) + 1, g(x, y + 1) + 1, g(x + 1, y + 1) + 1.41, g(x - 1, y + 1) + 1.41);
    }
  }
  return d;
}
export async function low(id) {
  const file = path.join(CACHE, 'low', `${id}.bin`);
  if (fs.existsSync(file)) {
    const b = fs.readFileSync(file), h = JSON.parse(b.subarray(0, 64).toString());
    return {
      ...h,
      w: b.subarray(64, 64 + NN),
      t: b.subarray(64 + NN, 64 + NN * 4),
      n: b.subarray(64 + NN * 4, 64 + NN * 5),
    };
  }
  const files = await Promise.all(['TCI', 'SCL', 'B08'].map((k) => new Cog(`${href(id)}${k}.tif`).open())),
    whole = await Promise.all(files.map((C) => {
      const L = C.pick(160), l = C.levels[L];
      return C.window(L, 0, 0, l.w - 1, l.h - 1);
    }));
  const [t, c, b] = whole,
    at = (m, x, y) => (Math.min(m.h - 1, y * m.h / N | 0) * m.w + Math.min(m.w - 1, x * m.w / N | 0)) * m.ch,
    empty = new Uint8Array(NN),
    seen = new Uint8Array(NN),
    cloud = new Uint8Array(NN),
    W = Buffer.alloc(NN),
    T = Buffer.alloc(NN * 3),
    I = Buffer.alloc(NN);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x, q = at(t, x, y), k = c.a[at(c, x, y)];
      empty[i] = t.a[q] + t.a[q + 1] + t.a[q + 2] < 3 ? 1 : 0;
      seen[i] = k === 3 || k === 8 || k === 9 || k === 10 ? 1 : 0;
      for (let h = 0; h < 3; h++) T[i * 3 + h] = t.a[q + h];
      I[i] = Math.min(255, b.a[at(b, x, y)] / 40);
    }
  }
  for (let y = 1; y < N - 1; y++) {
    for (let x = 1; x < N - 1; x++) {
      let n = 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) n += seen[(y + v) * N + x + u];
      cloud[y * N + x] = n >= 4 ? 1 : 0;
    }
  }
  const e = distance(empty, true), k = distance(cloud, false);
  for (let i = 0; i < NN; i++) W[i] = 255 * ss(0, 40, e[i]) * ss(1.5, 6, k[i]);
  const head = { x0: files[0].x0, y0: files[0].y0 };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, Buffer.concat([Buffer.from(JSON.stringify(head).padEnd(64)), W, T, I]));
  fs.renameSync(`${file}.${process.pid}`, file);
  return { ...head, w: W, t: T, n: I };
}

// ---------------------------------------------------------------------
//  고도(한 점 약 1km). 먼바다를 가릴 때만 쓴다
// ---------------------------------------------------------------------
function png(b) {
  let p = 8, w, h, ch;
  const z = [];
  while (p < b.length) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8);
    if (t === 'IHDR') {
      w = b.readUInt32BE(p + 8);
      h = b.readUInt32BE(p + 12);
      ch = b[p + 17] === 6 ? 4 : 3;
    }
    if (t === 'IDAT') z.push(b.subarray(p + 8, p + 8 + n));
    p += n + 12;
  }
  const r = zlib.inflateSync(Buffer.concat(z)), s = w * ch, o = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) {
    const f = r[y * (s + 1)];
    for (let x = 0; x < s; x++) {
      const v = r[y * (s + 1) + 1 + x],
        a = x >= ch ? o[y * s + x - ch] : 0,
        u = y ? o[(y - 1) * s + x] : 0,
        c = x >= ch && y ? o[(y - 1) * s + x - ch] : 0;
      let q = 0;
      if (f === 1) q = a;
      else if (f === 2) q = u;
      else if (f === 3) q = a + u >> 1;
      else if (f === 4) {
        const m = a + u - c, A = Math.abs(m - a), U = Math.abs(m - u), C = Math.abs(m - c);
        q = A <= U && A <= C ? a : U <= C ? u : c;
      }
      o[y * s + x] = v + q;
    }
  }
  return { ch, d: o };
}
export async function height() {
  const X0 = 107, Y0 = 47, NX = 8, NY = 7, W = NX * 256, H = NY * 256, file = path.join(CACHE, 'dem7.bin');
  let a;
  if (fs.existsSync(file)) {
    const b = fs.readFileSync(file);
    a = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  } else {
    a = new Float32Array(W * H);
    await Promise.all(Array.from({ length: NX * NY }, async (_, k) => {
      const x = k % NX,
        y = k / NX | 0,
        m = png(
          Buffer.from(
            await (await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/7/${X0 + x}/${Y0 + y}.png`))
              .arrayBuffer(),
          ),
        );
      for (let j = 0; j < 256; j++) {
        for (let i = 0; i < 256; i++) {
          const q = (j * 256 + i) * m.ch;
          a[(y * 256 + j) * W + x * 256 + i] = m.d[q] * 256 + m.d[q + 1] + m.d[q + 2] / 256 - 32768;
        }
      }
    }));
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(file, Buffer.from(a.buffer));
  }
  // 먼바다 정도(0~1): 둘레 2km 안에 뭍이나 얕은 바다가 없을수록 1. 경계가 계단처럼 보이지 않게 번지게 한다
  let far = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let m = -9999;
      for (let v = Math.max(0, y - 2); v <= Math.min(H - 1, y + 2); v++) {
        for (let u = Math.max(0, x - 2); u <= Math.min(W - 1, x + 2); u++) m = Math.max(m, a[v * W + u]);
      }
      far[y * W + x] = ss(-3, -20, m);
    }
  }
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) {
    const o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let t = 0;
        for (let k = -1; k <= 1; k++) {
          t += far[Math.max(0, Math.min(H - 1, y + k * dy)) * W + Math.max(0, Math.min(W - 1, x + k * dx))];
        }
        o[y * W + x] = t / 3;
      }
    }
    far = o;
  }
  const at = (lon, lat) => {
    const u = ((lon + 180) / 360 * 128 - X0) * 256 | 0,
      v = ((1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2 * 128 - Y0) * 256 | 0;
    return u < 0 || v < 0 || u >= W || v >= H ? -1 : v * W + u;
  };
  const uv = (
    lon,
    lat,
  ) => [
    ((lon + 180) / 360 * 128 - X0) * 256 - .5,
    ((1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2 * 128 - Y0) * 256 - .5,
  ];
  return {
    h: (lon, lat) => {
      const i = at(lon, lat);
      return i < 0 ? -999 : a[i];
    },
    far: (lon, lat) => {
      const [u, v] = uv(lon, lat), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
      if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return 1;
      const m = j * W + i;
      return (far[m] * (1 - f) + far[m + 1] * f) * (1 - g) + (far[m + W] * (1 - f) + far[m + W + 1] * f) * g;
    },
  };
}
